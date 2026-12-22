import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { z } from 'zod'
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { registerAppResource, registerAppTool, RESOURCE_MIME_TYPE } from '@modelcontextprotocol/ext-apps/server'
import type { OpenAIUiResourceMetadata, OpenAIUiToolMetadata } from '@openai/mcp-extensions/server'
import { Store, safeId } from './storage'
import { panelTitle } from './panelTab'
import { syncSchema, syncTask, taskStatus } from './progress'
import { defaults, version, type PanelReply, type Snapshot, type SnapshotParts } from '../shared/types'
import { recordCost } from './overhead'
import { options, petCommand } from './settings'
import { petAction } from './pets'
import { checkRelease } from './updates'
import { diagnose } from './diagnostics'
import { snapshot } from './transcript'

const uri = 'ui://codex-progress/panel-v2.html'
const html = readFileSync(join(__dirname, 'panel.html'), 'utf8')
const icons = (['light', 'dark'] as const).map(theme => ({
  src: 'data:image/svg+xml;base64,' + readFileSync(join(__dirname, '../assets', theme === 'dark' ? 'icon-dark.svg' : 'icon.svg')).toString('base64'),
  mimeType: 'image/svg+xml', theme, sizes: ['any'],
}))
const server = new McpServer({ name: 'codex-progress', version, title: panelTitle, icons })
const presentation = { availableDisplayModes: ['fullscreen','inline'], preferredDisplayMode: 'fullscreen' } satisfies OpenAIUiResourceMetadata
const entrypoint = { entrypoints: [{ type: 'thread' }], preferredModelDisplayMode: 'fullscreen' } satisfies OpenAIUiToolMetadata
const readOnly = { readOnlyHint: true, destructiveHint: false, openWorldHint: false, idempotentHint: true }
const appOnly = { ui: { visibility: ['app'] } }
const panelInput = { ticket: z.string().regex(/^[a-f0-9]{64}$/) }
const viewInput = { ...panelInput, instance: z.string().uuid().optional() }
const NO_THREAD = '无法绑定当前会话。'
type Meta = Record<string, unknown> | undefined
function threadOf(meta: Meta) {
  const thread = meta?.threadId ?? meta?.thread_id
  if (!safeId(thread) || (meta?.threadId && meta?.thread_id && meta.threadId !== meta.thread_id)) return
  return thread
}
function turnOf(meta: Meta) {
  const data = meta?.['x-codex-turn-metadata'] as Record<string, unknown> | undefined
  const value = data?.turn_id ?? meta?.turnId ?? meta?.turn_id
  return safeId(value) ? value : undefined
}
function failure(message: string) {
  return { isError: true, content: [{ type: 'text' as const, text: message }] }
}
function result(value: Record<string, unknown>) {
  return { content: [{ type: 'text' as const, text: JSON.stringify(value) }], structuredContent: value }
}
let db: Store | undefined
function store() { return db ??= new Store() }

// Keep resources referenced by saved tabs available after the upgrade.
for (const resourceUri of [uri, 'ui://codex-progress/panel-v1.html']) {
  registerAppResource(server, panelTitle, resourceUri, {
    description: '当前本地对话任务和输出速度。', mimeType: RESOURCE_MIME_TYPE,
  }, async () => ({ contents: [{ uri:resourceUri, mimeType: RESOURCE_MIME_TYPE, text: html, _meta: {
    ui: { prefersBorder: false, csp: { connectDomains: [], resourceDomains: [] } },
    'openai/ui': resourceUri === uri ? presentation : { ...presentation, availableDisplayModes:['fullscreen'] },
  } }] }))
}

const openConfig = {
  title: panelTitle,
  description: '仅 shouldOpen=true 或用户明确要求打开时调用一次，隐藏和心跳超时不重开。',
  inputSchema: {}, annotations: readOnly,
  _meta: { ui: { resourceUri: uri, visibility: ['app', 'model'] as ('app'|'model')[] }, 'openai/ui': entrypoint },
}
registerAppTool(server, 'progress_open', openConfig, async (_args, extra) => {
  const thread = threadOf(extra._meta)
  if (!thread) return failure(NO_THREAD)
  const s = store()
  // This acknowledges the request only. A view reports its own visibility.
  const reply = result({ requested:true })
  let ticket!: string
  s.change(thread, state => {
    ticket = s.issue(thread)
    recordCost(state, 'open', {}, reply.content[0].text)
  })
  // Desktop tracks live calls separately from results restored from history.
  // Give the UI a render opportunity on launch only, outside the transaction.
  await delay(250)
  return { ...reply, _meta: { ticket, issuedAt:Date.now() } }
})

server.registerTool('progress_sync', {
  title: '更新任务进度', inputSchema: syncSchema,
  description: 'plan 顺序启动，done 完成前 N 步并开始下一步。start/update+steps 或 changes 处理复杂任务，受阻或失败须给 reason。',
  annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false, idempotentHint: true },
}, (input, extra) => {
  const thread = threadOf(extra._meta)
  if (!thread) return failure(NO_THREAD)
  return result(syncTask(store(), thread, turnOf(extra._meta), input))
})

server.registerTool('progress_status', {
  title: '确认进度面板可见性', description: '查进度、可见性和会话是否已有面板。不要轮询。',
  inputSchema: { waitMs: z.number().int().min(0).max(3000).optional() }, annotations: readOnly,
}, async ({waitMs}, extra) => {
  const thread = threadOf(extra._meta)
  if (!thread) return failure(NO_THREAD)
  const s = store()
  const deadline = Date.now() + (waitMs ?? 0)
  const interval = s.settings().interval
  while (Date.now() < deadline && !s.visible(thread,interval)) await new Promise(r => setTimeout(r, 100))
  let status!: ReturnType<typeof taskStatus>
  s.change(thread, state => {
    status = taskStatus(s,thread,state)
    if (!state.task) return false
    recordCost(state,'status',waitMs == null ? {} : {waitMs},JSON.stringify(status))
    return 'counters'
  })
  return result(status)
})

// Digest only the blocks the client actually applied. A lost response is safe
// to retry, with no need for a second cache of tasks, tickets or transcripts.
const sections = ['progress','readings','settings','statistics'] as const
function panelReply(data: Snapshot, since?: string): PanelReply {
  const parts: SnapshotParts = {
    progress: {task:data.task, taskCurrent:data.taskCurrent, revision:data.revision, activity:data.activity ?? null},
    readings: {metrics:data.metrics,rejected:data.rejected},
    settings: data.settings ?? defaults,
    statistics: {overhead:data.overhead, release:data.release},
  }
  const hashes = sections.map(k => createHash('sha256').update(version).update(JSON.stringify(parts[k])).digest('hex').slice(0,16))
  const fingerprint = hashes.join('.')
  if (!since) return { snapshot:data, fingerprint }
  if (since === fingerprint) return { unchanged:true }
  const previous = since.split('.')
  // Also forces a full refresh after the server version changes.
  if (hashes.every((h,i) => h !== previous[i])) return { snapshot:data, fingerprint }
  const patch = Object.fromEntries(sections.flatMap((k,i) => previous[i] === hashes[i] ? [] : [[k,parts[k]]]))
  return { patch, fingerprint }
}

function readPanel(ticket: string, meta: Meta, instance?: string, visible?: boolean, since?: string, closed?: boolean) {
  const s = store()
  const thread = bound(ticket, meta)
  if (!thread) return { ...failure('面板与当前会话不匹配或已过期，请重新打开。'), structuredContent:{unbound:true} }
  const event = visible === undefined ? 'read' : visible ? 'show' : closed ? 'close' : 'hide'
  const owner = s.panelEvent(thread, ticket, instance ?? '', event)
  if (visible === false) return result({ visible: false })
  // Older panels only understand unbound. Stop them before reading the transcript.
  if (!owner) return { content:[], structuredContent:instance ? {standby:true} : {unbound:true} }
  const data = snapshot(s, thread)
  // Only the app consumes snapshots. Avoid duplicating the same data as text.
  return { content:[], structuredContent:{...panelReply(data,since)} }
}
server.registerTool('progress_read', {
  title: '读取面板数据', description: '供已绑定的进度面板读取当前会话。',
  inputSchema: { ...viewInput, inline:z.boolean().optional() },
  _meta: appOnly, annotations: { ...readOnly, readOnlyHint:false },
}, ({ticket,instance,inline}, extra) => {
  if (!inline) return readPanel(ticket, extra._meta, instance)
  const thread = bound(ticket, extra._meta)
  return result({ activate:!!thread && store().claimInline(thread, ticket) })
})
server.registerTool('progress_heartbeat', {
  title: '面板显示状态', description: '面板回报可见性并读取最新数据。',
  inputSchema: { ...viewInput, visible: z.boolean(), closed:z.boolean().optional(), since: z.string().regex(/^[a-f0-9]{16}(\.[a-f0-9]{16}){3}$/).optional() },
  _meta: appOnly, annotations: { ...readOnly, readOnlyHint: false },
}, ({ticket,instance,visible,since,closed}, extra) => readPanel(ticket, extra._meta, instance, visible, since, closed))

// Panel-only operations share the same host-thread and ticket checks as snapshots.
function bound(ticket: string, meta: Meta) {
  const thread = threadOf(meta)
  if (!thread && (meta?.threadId || meta?.thread_id)) return
  return store().identify(ticket, thread)
}
server.registerTool('progress_settings', {
  title:'保存面板偏好', _meta: appOnly, annotations:{ ...readOnly, readOnlyHint:false },
  inputSchema: { ...panelInput, patch: options.partial().optional(), pet: petCommand.optional() },
}, ({ticket,patch,pet},extra) => {
  const thread = bound(ticket,extra._meta)
  if (!thread) return failure(NO_THREAD)
  if (pet && !patch) return result(petAction(store(),thread,pet))
  if (!patch || pet) return failure('请选择一项操作。')
  const s = store(), settings = s.configure(patch)
  // Return the scoped readings with their label. A slow follow-up heartbeat
  // must never present older cross-turn data as belonging to this turn.
  if (patch.turnOnly != null || patch.filter != null) {
    const { settings: current, metrics, rejected } = snapshot(s,thread)
    return { content:[], structuredContent:{ settings:current, metrics, rejected } }
  }
  return result({ settings })
})
server.registerTool('progress_diagnostics', {
  title:'检查插件状态', _meta: appOnly, annotations:readOnly, inputSchema: panelInput,
}, ({ticket},extra) => {
  const thread = bound(ticket,extra._meta)
  return thread ? result({ health:diagnose(store(),thread) }) : failure(NO_THREAD)
})
server.registerTool('progress_check_update', {
  title:'检查 GitHub 正式版', _meta: appOnly, annotations:{ ...readOnly, openWorldHint:true, readOnlyHint:false },
  inputSchema: { ...panelInput, automatic:z.boolean() },
}, async ({ticket,automatic},extra) => bound(ticket,extra._meta)
  ? result({ release:await checkRelease(store(),automatic) }) : failure(NO_THREAD))

server.server.onclose = () => { db?.close() }
server.connect(new StdioServerTransport()).catch(() => {
  console.error('无法连接 MCP stdio')
  process.exitCode = 1
})
