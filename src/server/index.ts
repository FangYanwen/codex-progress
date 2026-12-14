import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { z } from 'zod'
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { registerAppResource, registerAppTool, RESOURCE_MIME_TYPE } from '@modelcontextprotocol/ext-apps/server'
import type { OpenAIUiResourceMetadata, OpenAIUiToolMetadata } from '@openai/mcp-extensions/server'
import { Store, safeId } from './storage'
import { syncSchema, syncTask, taskStatus } from './progress'
import { snapshot } from './transcript'

const uri = 'ui://codex-progress/panel-v1.html'
const html = readFileSync(join(__dirname, 'panel.html'), 'utf8')
const icons = (['light', 'dark'] as const).map(theme => ({
  src: 'data:image/svg+xml;base64,' + readFileSync(join(__dirname, '../assets', theme === 'dark' ? 'icon-dark.svg' : 'icon.svg')).toString('base64'),
  mimeType: 'image/svg+xml', theme, sizes: ['any'],
}))
const server = new McpServer({ name: 'codex-progress', version: '1.0.2', title: '任务进度与速度', icons })
const presentation = { availableDisplayModes: ['fullscreen'], preferredDisplayMode: 'fullscreen' } satisfies OpenAIUiResourceMetadata
const entrypoint = { entrypoints: [{ type: 'thread' }], preferredModelDisplayMode: 'fullscreen' } satisfies OpenAIUiToolMetadata
const readOnly = { readOnlyHint: true, destructiveHint: false, openWorldHint: false, idempotentHint: true }
const appOnly = { ui: { visibility: ['app'] } }
const panelInput = { ticket: z.string().regex(/^[a-f0-9]{64}$/) }
const NO_THREAD = '无法确认当前会话，请使用聊天进度清单。'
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

registerAppResource(server, '任务进度与速度', uri, {
  description: '当前本地对话任务和输出速度。', mimeType: RESOURCE_MIME_TYPE,
}, async () => ({ contents: [{ uri, mimeType: RESOURCE_MIME_TYPE, text: html, _meta: {
  ui: { prefersBorder: false, csp: { connectDomains: [], resourceDomains: [] } },
  'openai/ui': presentation,
} }] }))

const openConfig = {
  title: '任务进度与速度',
  description: '仅在首次 shouldOpen 或用户要求时打开进度面板。',
  inputSchema: {}, annotations: readOnly,
  _meta: { ui: { resourceUri: uri, visibility: ['app', 'model'] as ('app'|'model')[] }, 'openai/ui': entrypoint },
}
registerAppTool(server, 'progress_open', openConfig, async (_args, extra) => {
  const thread = threadOf(extra._meta)
  if (!thread) return failure(NO_THREAD)
  const s = store()
  s.change(thread, state => { state.attempted = true })
  const ticket = s.issue(thread)
  return { content: [{ type: 'text' as const, text: '请用 progress_status 确认可见。' }],
    _meta: { ticket } }
})

server.registerTool('progress_sync', {
  title: '更新任务进度', inputSchema: syncSchema,
  description: '首次 start + steps，之后仅传 taskId 和 changes。改清单用 update + steps。受阻或失败须给 reason。',
  annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false, idempotentHint: true },
}, (input, extra) => {
  const thread = threadOf(extra._meta)
  if (!thread) return failure(NO_THREAD)
  const s = store()
  const status = taskStatus(s, thread, syncTask(s, thread, turnOf(extra._meta), input))
  return result(input.action === 'start'
    ? { visible: status.visible, shouldOpen: status.shouldOpen }
    : { visible: status.visible })
})

server.registerTool('progress_status', {
  title: '确认进度面板可见性', description: '查询面板可见性和任务计数。',
  inputSchema: { waitMs: z.number().int().min(0).max(3000).optional() }, annotations: readOnly,
}, async ({waitMs}, extra) => {
  const thread = threadOf(extra._meta)
  if (!thread) return failure(NO_THREAD)
  const s = store()
  const deadline = Date.now() + (waitMs ?? 0)
  while (!s.visible(thread) && Date.now() < deadline) await new Promise(r => setTimeout(r, 100))
  return result(taskStatus(s, thread))
})

function readPanel(ticket: string, meta: Meta, visible?: boolean) {
  const s = store()
  const hostThread = threadOf(meta)
  if (!hostThread && (meta?.threadId || meta?.thread_id)) return failure(NO_THREAD)
  const thread = s.identify(ticket, hostThread)
  if (!thread) return failure('面板与当前会话不匹配或已过期，请重新打开。')
  if (visible === false) {
    s.heartbeat(ticket, false)
    return result({ visible: false })
  }
  const data = snapshot(s, thread)
  if (visible) s.heartbeat(ticket, true)
  return result({ snapshot: data })
}
server.registerTool('progress_read', {
  title: '读取面板数据', description: '供已绑定的进度面板读取当前会话。', inputSchema: panelInput,
  _meta: appOnly, annotations: readOnly,
}, ({ticket}, extra) => readPanel(ticket, extra._meta))
server.registerTool('progress_heartbeat', {
  title: '面板显示状态', description: '面板回报可见性并读取最新数据。', inputSchema: { ...panelInput, visible: z.boolean() },
  _meta: appOnly, annotations: { ...readOnly, readOnlyHint: false },
}, ({ticket,visible}, extra) => readPanel(ticket, extra._meta, visible))

server.server.onclose = () => { db?.close() }
server.connect(new StdioServerTransport()).catch(() => {
  console.error('无法连接 MCP stdio')
  process.exitCode = 1
})
