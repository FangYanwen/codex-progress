import { App } from '@modelcontextprotocol/ext-apps'
import type { PetAction } from '../shared/pets'
import { onMounted, onUnmounted, ref, shallowRef } from 'vue'
import { defaults, emptyMetrics, launchWindowMs, version, type Settings, type Health, type Snapshot, type PanelReply } from '../shared/types'

export type Link = 'loading' | 'online' | 'retry' | 'offline' | 'unbound' | 'standby'
export function useProgress() {
  const state = shallowRef<Snapshot>()
  const link = ref<Link>('loading')
  const client = new App({ name: 'codex-progress', version },
    { availableDisplayModes: ['fullscreen','inline'] }, { autoResize: false })
  const instance = crypto.randomUUID()
  const inline = ref(false)
  let ticket = '', issuedAt = 0, connected = false, closed = false, hasRead = false
  let poll: ReturnType<typeof setTimeout> | undefined
  let stale: ReturnType<typeof setTimeout> | undefined
  let generation = 0, failures = 0
  let inView = true, busy = false, queued = false, suspended = false, expired = false
  let fingerprint: string | undefined
  let sizeObserver: ResizeObserver | undefined
  const active = ref(true)
  let observer: IntersectionObserver | undefined
  const visible = () => !closed && !inline.value && !suspended && inView && document.visibilityState === 'visible' &&
    window.innerWidth > 0 && window.innerHeight > 0
  const message = ref('')
  const health = shallowRef<Health>()
  const saving = ref(false)
  const checking = ref(false)
  let nextCheck = 0
  async function action(name: string, args: Record<string,unknown> = {}) {
    const bound = ticket
    const reply = await client.callServerTool({ name, arguments:{ ticket, ...args } }, { timeout: 7500 })
    if (reply.isError || !reply.structuredContent || bound !== ticket) throw Error()
    return reply.structuredContent
  }
  async function save(patch: Partial<Settings> | undefined, pet?: PetAction) {
    if (saving.value) return
    saving.value = true
    message.value = ''
    try {
      const data = await action('progress_settings',pet ? {pet} : {patch})
      if (state.value) {
        const { settings, task, metrics, rejected } = data as Partial<Snapshot>
        const old = state.value
        if (settings) {
          const changed = old.settings?.turnOnly !== settings.turnOnly || old.settings?.filter !== settings.filter
          state.value = metrics || changed ? { ...old, settings, metrics:metrics ?? emptyMetrics(), rejected }
            : { ...old, settings }
        } else if (task && old.task?.id === task.id && old.task.startedAt === task.startedAt && old.task.updatedAt === task.updatedAt)
          state.value = { ...old, task }
      }
      theme()
      visibility(true)
      return true
    } catch { message.value = pet ? '未能更新工作室，请检查任务状态和连接。' : '未能保存，检查连接后重试。' }
    finally { saving.value = false }
  }
  async function diagnose() {
    message.value = ''
    health.value = undefined
    try { health.value = (await action('progress_diagnostics')).health as Health }
    catch { message.value = '自检不可用，请重新打开面板并检查版本。' }
  }
  async function check(automatic = false) {
    if (checking.value) return
    checking.value = true
    if (!automatic) message.value = ''
    try { await action('progress_check_update', { automatic }); void refresh() }
    catch { if (!automatic) message.value = '更新检测暂不可用。' }
    finally { checking.value = false }
  }
  async function open(url: string) {
    try {
      if ((await client.openLink({ url })).isError) throw Error()
    } catch { message.value = '请复制网址到浏览器打开 ' + url }
  }
  function theme() {
    const context = client.getHostContext()
    const value = state.value?.settings?.theme ?? 'auto'
    document.documentElement.dataset.theme = value === 'auto' ? context?.theme ?? '' : value
  }
  async function reportHidden(teardown = false) {
    if (!connected || !ticket || expired) return
    try {
      await client.callServerTool({ name: 'progress_heartbeat',
        arguments: { ticket, instance, visible: false, closed:teardown } }, { timeout: 900 })
    } catch { /* Server also expires stale visibility leases. */ }
  }
  // At most one poll in flight. Visibility and binding changes invalidate old replies.
  async function refresh() {
    clearTimeout(poll)
    if (!connected || !ticket || !visible() || expired) return
    if (busy) { queued = true; return }
    busy = true
    const seq = generation, initial = !hasRead
    try {
      const result = await client.callServerTool(initial
        ? { name:'progress_read', arguments:{ ticket, instance } }
        : { name:'progress_heartbeat', arguments:{ ticket, instance, visible:true, since:fingerprint } }, { timeout:3000 })
      if (seq !== generation || !visible()) return
      const reply = result.structuredContent as PanelReply | undefined
      if (reply?.standby || reply?.unbound) {
        expired = true
        active.value = false
        document.documentElement.toggleAttribute('data-paused',true)
        link.value = reply.standby ? 'standby' : 'unbound'
        if (reply.standby) {
          state.value = undefined
          // A host may ignore this request. In either case this view stays idle.
          void client.requestTeardown().catch(() => {})
        }
        return
      }
      if (result.isError || !reply) throw Error('invalid snapshot')
      const old = state.value
      if (reply.snapshot?.metrics) state.value = reply.snapshot
      else if (old && reply.patch && fingerprint) {
        const p = reply.patch
        // Replace whole groups, so absent optional fields cannot leak from an old reading.
        state.value = {
          ...(p.progress ?? { task:old.task, taskCurrent:old.taskCurrent, revision:old.revision, activity:old.activity }),
          ...(p.readings ?? { metrics:old.metrics, rejected:old.rejected }),
          settings:p.settings ?? old.settings,
          ...(p.statistics ?? { overhead:old.overhead, release:old.release }),
        }
      } else if (!reply.unchanged || !old || !fingerprint) throw Error('missing snapshot')
      if (!reply.unchanged) fingerprint = reply.fingerprint
      if (initial || reply.patch?.settings || reply.snapshot) theme()
      const data = state.value!
      if (data.settings?.daily && Date.now() >= nextCheck && Date.now() - (data.release?.at ?? 0) >= 86400000) {
        nextCheck = Date.now() + 86400000
        void check(true)
      }
      link.value = 'online'
      failures = 0
      hasRead = true
    } catch {
      if (seq !== generation || !visible()) return
      failures++
      link.value = failures < 3 ? 'retry' : 'offline'
      hasRead = false
      fingerprint = undefined
    } finally {
      busy = false
      const immediate = queued
      queued = false
      if (visible() && !expired && (seq === generation || immediate)) {
        const delay = failures ? Math.min(10000, failures * 2000) : (state.value?.settings ?? defaults).interval * 1000
        poll = setTimeout(refresh,immediate ? 0 : delay)
      }
    }
  }
  function visibility(force = false) {
    if (expired || closed) return
    const shown = visible()
    if (!force && active.value === shown) return
    active.value = shown
    document.documentElement.toggleAttribute('data-paused',!shown)
    ++generation
    clearTimeout(poll)
    hasRead = false
    fingerprint = undefined
    if (shown) void refresh()
    else if (!inline.value) void reportHidden()
  }
  // Codex can restore a completed tool call without opening its fullscreen tab.
  // An inline view never renders a second workshop or starts a heartbeat.
  function displayMode(mode: string) {
    const next = mode === 'inline'
    if (next === inline.value) return
    inline.value = next
    if (next) {
      if (connected) void reportHidden(true)
      state.value = undefined
      void client.sendSizeChanged({height:48}).catch(() => {})
    }
    visibility(true)
  }
  async function startView() {
    if (!connected || !ticket || closed) return
    if (!inline.value) return visibility(true)
    if (!issuedAt || Date.now()-issuedAt > launchWindowMs ||
        !client.getHostContext()?.availableDisplayModes?.includes('fullscreen')) return
    const seq = generation
    try {
      const claim = await action('progress_read',{inline:true})
      if (!claim.activate || seq !== generation || !inline.value) return
      const result = await client.requestDisplayMode({mode:'fullscreen'},{timeout:3000})
      if (seq === generation && result.mode === 'fullscreen') displayMode(result.mode)
    } catch { /* An unavailable display mode leaves the manual entrypoint accessible. */ }
  }
  const resize = () => visibility()
  const resume = () => { suspended = false; visibility() }
  const leave = () => {
    suspended = true
    visibility()
  }
  function shutdown(teardown = false) {
    if (closed) return
    closed = true
    active.value = false
    ++generation
    clearTimeout(poll)
    clearTimeout(stale)
    observer?.disconnect()
    sizeObserver?.disconnect()
    document.removeEventListener('visibilitychange', resize)
    window.removeEventListener('resize', resize)
    window.removeEventListener('pageshow', resume)
    window.removeEventListener('focus', resume)
    window.removeEventListener('pagehide', leave)
    if (!inline.value) return reportHidden(teardown)
  }
  client.onhostcontextchanged = context => {
    theme()
    if (context.displayMode) displayMode(context.displayMode)
  }
  client.ontoolresult = params => {
    const token = params._meta?.ticket
    if (params.isError || typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token)) {
      if (!ticket) link.value = 'unbound'
      return
    }
    if (token !== ticket) {
      ++generation
      fingerprint = undefined
      expired = false
      failures = 0
      health.value = undefined
      message.value = ''
      state.value = undefined
      ticket = token
      issuedAt = typeof params._meta?.issuedAt === 'number' ? params._meta.issuedAt : 0
      hasRead = false
      link.value = 'loading'
      void startView()
    }
  }
  client.onteardown = async () => { await shutdown(true); return {} }
  onMounted(async () => {
    // An inactive tab can hide its iframe without changing the parent window's visibility.
    if (typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(([entry]) => {
        const shown = !!entry?.isIntersecting && entry.intersectionRatio > 0
        if (shown !== inView) { inView = shown; visibility() }
      })
      observer.observe(document.documentElement)
    }
    if (typeof ResizeObserver !== 'undefined') {
      sizeObserver = new ResizeObserver(resize)
      sizeObserver.observe(document.documentElement)
    }
    document.addEventListener('visibilitychange', resize)
    window.addEventListener('resize', resize)
    window.addEventListener('pageshow', resume)
    window.addEventListener('focus', resume)
    window.addEventListener('pagehide', leave)
    visibility()
    stale = setTimeout(() => { if (link.value === 'loading') link.value = 'unbound' }, 7500)
    try {
      await client.connect(undefined, { timeout: 6000 })
      displayMode(client.getHostContext()?.displayMode ?? 'fullscreen')
      connected = true
      theme()
      void startView()
    } catch { link.value = 'unbound' }
  })
  onUnmounted(() => { void shutdown() })
  return { state, link, inline, active, refresh, message, health, save, saving, diagnose, check, checking, open }
}
