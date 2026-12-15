import {
  computed,
  inject,
  provide,
  reactive,
  ref,
  watch,
  onScopeDispose,
  type InjectionKey,
  type Ref,
} from 'vue'
import {
  isPet,
  studioPreferences,
  type PetPreferences,
  type PetAction,
} from '../../shared/pets'
import { defaults, type Snapshot } from '../../shared/types'
import { activeJob } from '../../shared/activity'
import { direct, type PanelPage } from './catalog'
import { workshopState } from './state'
import { dateKey, festivalAt, type Festival } from './festivals'
import { panelStatus } from '../runtimeStatus'
import type { Link } from '../bridge'

type Save = (patch: undefined, action: PetAction) => Promise<boolean | undefined>
const context: InjectionKey<ReturnType<typeof createWorkshop>> = Symbol('workshop')

function createWorkshop(
  snapshot: Ref<Snapshot | undefined>,
  clock: Ref<number>,
  active: Ref<boolean>,
  link: Ref<Link>,
  saving: Ref<boolean>,
  save: Save
) {
  const settings = computed(() => snapshot.value?.settings ?? defaults)
  const prefs = computed(() => studioPreferences(settings.value.pets))
  const task = computed(() => (snapshot.value?.taskCurrent === false ? undefined : snapshot.value?.task))
  const key = computed(() => (task.value ? JSON.stringify([task.value.id, task.value.startedAt]) : ''))
  const assigned = computed(() => {
    const id = task.value?.assignedPet
    return isPet(id) ? id : undefined
  })
  const runtime = computed(() =>
    snapshot.value ? panelStatus(link.value, snapshot.value, clock.value) : 'reconnect'
  )
  const operation = computed(() => {
    const a = snapshot.value?.activity, t = task.value
    if (!a || !t || link.value !== 'online' || !prefs.value.enabled || t.endedAt ||
        a.at < t.updatedAt || t.steps.filter(s => s.status === 'in_progress').length !== 1 ||
        t.steps.some(s => ['failed', 'blocked', 'interrupted'].includes(s.status))) return
    return activeJob(a, Math.max(clock.value, Date.now()))
  })
  const state = computed(() => workshopState(task.value, runtime.value, operation.value))
  const target = computed(() => {
    const { targets, pose, steps } = state.value
    return targets[0] ?? state.value.active[0] ?? (pose === 'complete' ? steps[steps.length - 1] : undefined)
  })
  const role = computed(() => {
    const step = target.value
    const base = direct(step?.title ?? '', step ? state.value.steps.indexOf(step) : 0, prefs.value.members, assigned.value)
    return { pet: base.pet, tool: operation.value ?? base.tool }
  })
  const pet = computed(() => role.value.pet)
  const canAssign = computed(() => !!task.value && !task.value.endedAt && state.value.pose !== 'complete')
  const busy = computed(() => saving.value || link.value !== 'online')
  const day = computed(() => dateKey(new Date(clock.value)))
  const actual = computed(() => festivalAt(day.value))
  const preview = ref<Festival>()
  const holiday = computed(() => preview.value ?? (prefs.value.festivals ? actual.value : undefined))
  const page = ref<PanelPage>()
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  const reduce = ref(motion.matches)
  const readMotion = () => {
    reduce.value = motion.matches
  }
  motion.addEventListener('change', readMotion)
  onScopeDispose(() => motion.removeEventListener('change', readMotion))
  const enabledMotion = computed(() => active.value && settings.value.animation && !reduce.value)
  const color = window.matchMedia('(prefers-color-scheme: dark)')
  const resolved = () => {
    const host = document.documentElement.dataset.theme
    return host ? host === 'dark' : color.matches
  }
  const darkHost = ref(resolved())
  const updateTheme = () => { darkHost.value = resolved() }
  const observer = new MutationObserver(updateTheme)
  observer.observe(document.documentElement, { attributes:true, attributeFilter:['data-theme'] })
  color.addEventListener('change', updateTheme)
  onScopeDispose(() => {
    observer.disconnect()
    color.removeEventListener('change', updateTheme)
  })
  const dark = computed(() => prefs.value.lighting === 'auto' ? darkHost.value : prefs.value.lighting === 'dark')

  function view(next?: PanelPage) {
    page.value = next
  }
  async function command(action: PetAction, close = false) {
    if (busy.value) return false
    const ok = await save(undefined, action)
    if (ok && close) view()
    return !!ok
  }
  const configure = (changes: Partial<PetPreferences>, close = false) =>
    command({ type: 'preferences', changes }, close)
  watch(key, () => {
    if (['report', 'pick'].includes(page.value ?? '')) view()
  })
  watch(
    () => prefs.value.enabled,
    (enabled) => {
      if (!enabled) {
        preview.value = undefined
        view()
      }
    }
  )
  // Previews are ephemeral and scoped to this iframe, even when the host changes tickets.
  watch(snapshot, (value) => {
    if (!value) {
      preview.value = undefined
      view()
    }
  })
  return reactive({
    settings,
    prefs,
    task,
    key,
    pet,
    assigned,
    target,
    role,
    operation,
    dark,
    state,
    canAssign,
    busy,
    actual,
    holiday,
    preview,
    page,
    enabledMotion,
    view,
    command,
    configure,
    active,
  })
}
export function provideWorkshop(...args: Parameters<typeof createWorkshop>) {
  const w = createWorkshop(...args)
  provide(context, w)
  return w
}
export function useWorkshop() {
  const w = inject(context)
  if (!w) throw Error('工作室上下文未初始化')
  return w
}
