import { App } from '@modelcontextprotocol/ext-apps'
import { nextTick, onMounted, onUnmounted, ref, shallowRef } from 'vue'
import { defaults, version, type Settings, type Health, type Snapshot } from '../shared/types'

type Link = 'loading' | 'online' | 'retry' | 'unbound'
export function useProgress() {
  const state = shallowRef<Snapshot>()
  const link = ref<Link>('loading')
  const client = new App({ name: 'codex-progress', version },
    { availableDisplayModes: ['fullscreen'] }, { autoResize: false })
  let ticket = '', connected = false, closed = false, hasRead = false
  let poll: ReturnType<typeof setTimeout> | undefined
  let stale: ReturnType<typeof setTimeout> | undefined
  let generation = 0, failures = 0
  let inView = true
  let observer: IntersectionObserver | undefined
  const visible = () => !closed && inView && document.visibilityState === 'visible' &&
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
  async function save(patch: Partial<Settings>) {
    if (saving.value) return
    saving.value = true
    message.value = ''
    try {
      const data = await action('progress_settings',{patch})
      if (state.value) state.value = { ...state.value, settings: data.settings as Settings }
      theme()
      void refresh()
    } catch { message.value = '未能保存，检查连接后重试。' }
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
  async function reportHidden() {
    if (!connected || !ticket) return
    try {
      await client.callServerTool({ name: 'progress_heartbeat', arguments: { ticket, visible: false } }, { timeout: 900 })
    } catch { /* Server also expires stale visibility leases. */ }
  }
  async function refresh() {
    clearTimeout(poll)
    if (!connected || !ticket || !visible()) return
    const seq = ++generation
    try {
      const result = await client.callServerTool(
        hasRead ? { name: 'progress_heartbeat', arguments: { ticket, visible: true } }
          : { name: 'progress_read', arguments: { ticket } }, { timeout: 3000 })
      if (seq !== generation || !visible()) return
      const data = result.structuredContent?.snapshot as Snapshot | undefined
      if (result.isError || !data?.metrics) throw Error('unbound')
      state.value = data
      theme()
      if (data.settings?.daily && Date.now() >= nextCheck && Date.now() - (data.release?.at ?? 0) >= 86400000) {
        nextCheck = Date.now() + 86400000
        void check(true)
      }
      link.value = 'online'
      failures = 0
      if (!hasRead) {
        hasRead = true
        await nextTick()
        if (seq === generation && visible()) void refresh()
        return
      }
    } catch {
      if (seq !== generation || !visible()) return
      link.value = 'retry'
      failures++
      hasRead = false
    }
    if (seq === generation && visible()) {
      poll = setTimeout(refresh, failures ? Math.min(10000, failures * 2000) : (state.value?.settings ?? defaults).interval * 1000)
    }
  }
  function visibility() {
    ++generation
    clearTimeout(poll)
    if (visible()) void refresh()
    else void reportHidden()
  }
  function shutdown() {
    if (closed) return
    closed = true
    ++generation
    clearTimeout(poll)
    clearTimeout(stale)
    observer?.disconnect()
    document.removeEventListener('visibilitychange', visibility)
    window.removeEventListener('pagehide', shutdown)
    return reportHidden()
  }
  client.onhostcontextchanged = theme
  client.ontoolresult = params => {
    const token = params._meta?.ticket
    if (params.isError || typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token)) {
      if (!ticket) link.value = 'unbound'
      return
    }
    if (token !== ticket) {
      health.value = undefined
      message.value = ''
      state.value = undefined
      ticket = token
      hasRead = false
      link.value = 'loading'
    }
    void refresh()
  }
  client.onteardown = async () => { await shutdown(); return {} }
  onMounted(async () => {
    // An inactive tab can hide its iframe without changing the parent window's visibility.
    if (typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(([entry]) => {
        const shown = !!entry?.isIntersecting && entry.intersectionRatio > 0
        if (shown !== inView) { inView = shown; visibility() }
      })
      observer.observe(document.documentElement)
    }
    document.addEventListener('visibilitychange', visibility)
    window.addEventListener('pagehide', shutdown)
    stale = setTimeout(() => { if (link.value === 'loading') link.value = 'unbound' }, 7500)
    try {
      await client.connect(undefined, { timeout: 6000 })
      connected = true
      theme()
      void refresh()
    } catch { link.value = 'unbound' }
  })
  onUnmounted(() => { void shutdown() })
  return { state, link, refresh, message, health, save, saving, diagnose, check, checking, open }
}
