import { closeSync, fstatSync, openSync, readSync, readdirSync, realpathSync } from 'node:fs'
import { basename, join, relative, isAbsolute, sep, toNamespacedPath } from 'node:path'
import type { Sample, Snapshot } from '../shared/types'
import { codexHome, safeId, type Store } from './storage'
import { count, sample } from './metrics'
import { stopTask } from './lifecycle'

interface AnswerWindow { start: number; end: number; turn: string }
interface Cursor {
  file: string; pos: number; tail: Buffer; skip: boolean; verified: boolean
  ino?: number; turn?: string; window?: AnswerWindow; mixed?: boolean; candidate?: Sample
  output?: number; ttft?: number; answer?: Sample; model?: string; tier?: string; ended?: boolean
  startedAt?: number; hint?: string; plan?: boolean
  ends: { turn: string; at: number; interrupted: boolean }[]
}
const cursors = new Map<string, Cursor>()
const lookup = new Map<string, number>()
const root = join(codexHome, 'sessions')
const day = 86400000
const cutoff = () => Date.now() - 30 * day

// Only a hook-provided path or the exact thread id in its creation-day directory is eligible.
function locate(thread: string, hint?: string) {
  if (!safeId(thread)) return
  const suffix = '-' + thread + '.jsonl'
  function accept(path: string) {
    try {
      const real = realpathSync(path)
      const name = basename(real)
      // Hooks can supply the Windows extended-length form even when CODEX_HOME is a drive path.
      const rel = relative(toNamespacedPath(realpathSync(root)), toNamespacedPath(real))
      if (rel.startsWith('..' + sep) || isAbsolute(rel) || !name.startsWith('rollout-') || !name.endsWith(suffix)) return
      return real
    } catch { return }
  }
  if (hint && isAbsolute(hint)) {
    const file = accept(hint)
    if (file) return file
  }
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f-]{21}$/i.test(thread)) return
  const created = Number.parseInt(thread.replaceAll('-', '').slice(0, 12), 16)
  for (const offset of [0, -day, day]) {
    const dir = join(root, ...new Date(created + offset).toISOString().slice(0,10).split('-'))
    try {
      const hit = readdirSync(dir).filter(x => x.startsWith('rollout-') && x.endsWith(suffix))
      if (hit.length === 1) return accept(join(dir, hit[0]))
    } catch { /* An adjacent day need not exist. */ }
  }
}

function readLine(c: Cursor, thread: string, line: Buffer) {
  // Skip wire messages and tool payloads. Only their top-level kind is needed to reject mixed samples.
  const prefix = line.toString('utf8', 0, 280)
  if (prefix.includes('"type":"response_item"')) {
    if (/"type":"(?:custom_tool_call|function_call|web_search_call|computer_call|image_generation_call)"/.test(prefix)) c.mixed = true
    return
  }
  if (!/("(?:session_meta|event_msg|token_usage_record|turn_context)")/.test(prefix)) return
  let record
  try { record = JSON.parse(line.toString('utf8')) } catch { c.mixed = true; return }
  const p = record?.payload
  if (!p) return
  if (record.type === 'session_meta') {
    if (p.id !== thread) throw Error('会话标识不匹配')
    c.verified = true
    return
  }
  if (!c.verified || (p.thread_id && p.thread_id !== thread)) return
  if (record.type === 'turn_context') {
    if (typeof p.model === 'string') c.model = p.model
    return
  }
  const at = Date.parse(record.timestamp)
  if (!Number.isFinite(at) || at < cutoff()) return
  if (record.type === 'token_usage_record') {
    if (p.turn_id !== c.turn) return
    if (count(p.turn_token_usage?.output_tokens)) c.output = p.turn_token_usage.output_tokens
    if (typeof p.model === 'string') c.model = p.model
    c.candidate = visibleSample(c, p.usage)
    c.window = undefined
    c.mixed = false
    return
  }
  if (record.type !== 'event_msg') return
  switch (p.type) {
    case 'thread_settings_applied': {
      const settings = p.thread_settings
      if (typeof settings?.model === 'string') c.model = settings.model
      c.tier = typeof settings?.service_tier === 'string' ? settings.service_tier : undefined
      break
    }
    case 'task_started':
      c.startedAt = at
      c.turn = safeId(p.turn_id) ? p.turn_id : undefined
      c.ttft = c.output = c.window = c.candidate = undefined
      c.ended = c.plan = c.mixed = false
      break
    case 'item_completed': {
      if (!c.turn || p.turn_id !== c.turn) break
      if (p.item?.type === 'AgentMessage' && p.item.phase === 'final_answer') {
        c.plan = false
        if (c.window) c.mixed = true
        c.window = { turn: p.turn_id, start: p.started_at_ms, end: p.completed_at_ms }
      } else if (!['Reasoning','UserMessage','HookPrompt'].includes(p.item?.type)) {
        // A Plan item has no separately timed answer body. It must never replace an answer sample.
        if (p.item?.type === 'Plan') c.plan = true
        c.mixed = true
      }
      break
    }
    case 'token_count':
      if (c.window) c.candidate = visibleSample(c, p.info?.last_token_usage)
      c.window = undefined
      c.mixed = false
      break
    case 'task_complete':
    case 'turn_aborted':
    case 'task_aborted':
      if (!c.turn || p.turn_id !== c.turn) break
      c.ended = true
      c.ends.push({turn: c.turn, at, interrupted: p.type !== 'task_complete'})
      if (c.ends.length > 64) c.ends.shift()
      if (count(p.time_to_first_token_ms)) c.ttft = p.time_to_first_token_ms
      if (p.type === 'task_complete' && !c.plan) c.answer = c.candidate
      c.candidate = c.window = undefined
      break
  }
}

function visibleSample(c: Cursor, usage: { output_tokens?: number; reasoning_output_tokens?: number } | undefined) {
  if (!c.window || c.window.turn !== c.turn || c.mixed || !count(usage?.output_tokens) || !count(usage?.reasoning_output_tokens)) return
  return sample(usage.output_tokens - usage.reasoning_output_tokens, c.window.start, c.window.end)
}

function cursor(file: string, hint?: string): Cursor {
  return { file, hint, pos: 0, tail: Buffer.alloc(0), verified: false, skip: false, ends: [] }
}
function advance(thread: string, hint?: string) {
  let c = cursors.get(thread)
  if (!c || c.hint !== hint) {
    if (!hint && (lookup.get(thread) ?? 0) > Date.now()) return
    const file = locate(thread, hint)
    if (!file) {
      if (lookup.size > 32) lookup.clear()
      lookup.set(thread, Date.now() + 5000)
      return
    }
    if (cursors.size >= 12) cursors.delete(cursors.keys().next().value!)
    c = cursor(file, hint)
    cursors.set(thread, c)
  }
  const file = openSync(c.file, 'r')
  try {
    const { size, ino } = fstatSync(file)
    if (size < c.pos || (c.ino !== undefined && c.ino !== ino)) {
      c = cursor(c.file, hint)
      cursors.set(thread, c)
    }
    c.ino = ino
    // Bound each poll, keep incomplete UTF-8 records intact, and never store raw lines in SQLite.
    const until = Math.min(size, c.pos + 8 * 1024 * 1024)
    while (c.pos < until) {
      const chunk = Buffer.allocUnsafe(Math.min(256 * 1024, until - c.pos))
      const n = readSync(file, chunk, 0, chunk.length, c.pos)
      if (!n) break
      c.pos += n
      const b = Buffer.concat([c.tail, chunk.subarray(0, n)])
      let start = 0, end: number
      while ((end = b.indexOf(10, start)) >= 0) {
        if (!c.skip) readLine(c, thread, b.subarray(start, end))
        c.skip = false
        start = end + 1
      }
      if (b.length - start > 2 * 1024 * 1024) { c.skip = true; c.mixed = true }
      c.tail = c.skip ? Buffer.alloc(0) : Buffer.from(b.subarray(start))
    }
    if (c.pos < size) return null
    return c.verified ? c : undefined
  } finally { closeSync(file) }
}

export function snapshot(store: Store, thread: string): Snapshot {
  let state = store.read(thread)
  const metrics = state.metrics
  try {
    const c = advance(thread, state.transcript)
    metrics.reading = c === null ? 'pending' : c ? 'ready' : 'unavailable'
    if (c) {
      if (c.answer && c.answer.at >= cutoff()) metrics.answer = c.answer
      if (!state.turn || state.turn === c.turn || state.stopped || (c.startedAt ?? 0) > (state.hooksAt ?? 0)) {
        metrics.model = c.model ?? metrics.model
        metrics.tier = c.tier
        metrics.ttftMs = c.ttft
        metrics.outputTokens = c.output ?? (state.turn === c.turn ? metrics.outputTokens : undefined)
        if (c.ended) metrics.measuring = false
      }
      // Persist termination when Hooks are unavailable, even if the panel reopens in a later turn.
      const task = state.task
      if (task && !task.endedAt) {
        const end = c.ends.find(e => e.at >= task.updatedAt && (!state.taskTurn || state.taskTurn === e.turn))
        if (end) state = store.change(thread, current => {
          if (current.revision === state.revision && current.task?.id === task.id) {
            stopTask(current, end.turn, end.interrupted, end.at)
          }
        })
      }
    }
  } catch {
    metrics.reading = 'unavailable'
    cursors.delete(thread)
  }
  return { task: state.task, metrics, revision: state.revision }
}
