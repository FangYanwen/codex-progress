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
  emptyCollection,
  petDefaults,
  type PetId,
  type PetPreferences,
  type PetAction,
} from '../../shared/pets'
import { defaults, type Snapshot } from '../../shared/types'
import { pets, type PanelPage } from './catalog'
import { progressFor } from './growth'
import { workshopState } from './state'
import { dateKey, festivalAt, type Festival } from './festivals'
import { periodAt } from './dayNight'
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
  const prefs = computed(() => settings.value.pets ?? petDefaults)
  const blank = emptyCollection()
  const collection = computed(() => snapshot.value?.collection ?? blank)
  const task = computed(() => (snapshot.value?.taskCurrent === false ? undefined : snapshot.value?.task))
  const key = computed(() => (task.value ? JSON.stringify([task.value.id, task.value.startedAt]) : ''))
  const binding = computed(() => task.value?.workshop)
  const pet = computed(() => binding.value?.currentPet ?? prefs.value.defaultPet)
  const room = computed(() =>
    prefs.value.workstation === 'auto' ? pets[pet.value].home : prefs.value.workstation
  )
  const profile = (id: PetId) => progressFor(id, collection.value.profiles[id])
  const growth = computed(() => profile(pet.value))
  const runtime = computed(() =>
    snapshot.value ? panelStatus(link.value, snapshot.value, clock.value) : 'reconnect'
  )
  const state = computed(() => workshopState(task.value, runtime.value))
  const canAssign = computed(() => !!binding.value && !task.value?.endedAt)
  const busy = computed(() => saving.value || link.value !== 'online')
  const day = computed(() => dateKey(new Date(clock.value)))
  const period = computed(() => (prefs.value.dayNight ? periodAt(new Date(clock.value).getHours()) : 'day'))
  const actual = computed(() => festivalAt(day.value))
  const preview = ref<Festival>()
  const holiday = computed(() => preview.value ?? (prefs.value.festivals ? actual.value : undefined))
  const page = ref<PanelPage>()
  const inspected = ref<PetId>(pet.value)
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  const reduce = ref(motion.matches)
  const readMotion = () => {
    reduce.value = motion.matches
  }
  motion.addEventListener('change', readMotion)
  onScopeDispose(() => motion.removeEventListener('change', readMotion))
  const enabledMotion = computed(() => active.value && settings.value.animation && !reduce.value)
  function view(next?: PanelPage, id?: PetId) {
    if (next === 'growth') inspected.value = id ?? pet.value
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
    if (['report', 'item', 'pick'].includes(page.value ?? '')) view()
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
    collection,
    task,
    key,
    binding,
    pet,
    room,
    profile,
    growth,
    state,
    canAssign,
    busy,
    period,
    actual,
    holiday,
    preview,
    page,
    inspected,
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
  if (!w) throw Error('工坊上下文未初始化')
  return w
}
