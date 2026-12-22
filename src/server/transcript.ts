import { closeSync, fstatSync, openSync, readSync, readdirSync, realpathSync } from 'node:fs'
import { basename, join, relative, isAbsolute, sep, toNamespacedPath } from 'node:path'
import type { BodyKind, Readings, Sample, Snapshot, Usage, Settings } from '../shared/types'
import { codexHome, safeId, type Store } from './storage'
import { count, sample, addUsage, usageOf } from './metrics'
import { stopTask } from './lifecycle'
import { retired } from './turns'
import { panelTask } from './pets'
import { ActivityTrace } from './activity'
import { maxWaitMs } from '../shared/activity'
import { addEstimate } from './overhead'

interface AnswerWindow { start: number; end: number; turn: string; kind: BodyKind; counted: boolean }
interface Cursor extends Readings {
  pluginCalls: Set<string>
  pluginTokens?: number
  trackOperations?: boolean
  activity?: ActivityTrace
  recent?: { turn: string; pos: number; seen?: number; trace?: ActivityTrace }
  rates: number[]
  rejected: number
  firstUsageAt?: number
  recentUsage: number[]
  gapAt?: number
  since: number; days: number; seen: Set<string>; usage?: Usage; sum?: Usage; requests?: number
  filter: boolean; groupAt: number
  file: string; pos: number; tail: Buffer; skip: boolean; verified: boolean
  ino?: number; turn?: string; window?: AnswerWindow; mixed?: boolean
  output?: number; model?: string; tier?: string; ended?: boolean
  startedAt?: number; hint?: string; firstRequestDone?: boolean
  ends: { turn: string; at: number; interrupted: boolean }[]
}
const cursors = new Map<string, Cursor>()
const lookup = new Map<string, number>()
const root = join(codexHome, 'sessions')
const day = 86400000
function switchGroup(c: Cursor, model: string | undefined, tier: string | undefined, at: number) {
  const key = JSON.stringify([model, tier])
  if (c.group === key) return
  if (c.group && (c.model !== undefined || c.tier !== undefined || c.answer)) {
    c.groupAt = at
    c.rates = []
    c.rejected = 0
    c.firstUsageAt = undefined
    c.recentUsage = []
    c.gapAt = undefined
    c.bodies = []
    c.answer = c.rejectedAt = c.rejectReason = undefined
  }
  c.group = key
  c.model = model
  c.tier = tier
}

// A batched message may arrive in a burst. Its delivery window is not a
// reliable generation timer. Never apply this filter to request timings.
const minBodyMs = 750
function recordBody(c: Cursor, body: Sample, kind: BodyKind) {
  if (!c.turn || body.at <= Math.max(c.answer?.at ?? 0, c.rejectedAt ?? 0)) return
  const sorted = [...c.rates].sort((a,b) => a - b)
  const n = sorted.length
  const median = n >= 3 ? (sorted[(n - 1) >> 1] + sorted[n >> 1]) / 2 : undefined
  if (c.filter && (body.durationMs < minBodyMs ||
      (body.durationMs < 2000 && median !== undefined && body.speed > 2.5 * median))) {
    c.rejectReason = body.durationMs < minBodyMs ? 'short' : 'burst'
    c.rejected++
    c.rejectedAt = body.at
    return
  }
  c.rates = [...c.rates, body.speed].slice(-5)
  c.rejected = 0
  c.answer = { ...body, turn: c.turn, kind, screened: c.filter ? true : undefined, model: c.model, tier: c.tier }
  c.bodies = [...(c.bodies ?? []), c.answer].slice(-29)
  c.rejectReason = undefined
}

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

// The first timed assistant message gives an estimate. A tool-only response
// only bounds the delay from above. Never time a later request as the first.
// If Hooks were turned off mid-session, the last Pre may look live forever.
// Only resolve that conflict using a verified session and a newer scoped
// event. Never infer a turn from an unscoped tool call or from wall time.
export function confirmsTurn(thread: string, hint: string | undefined, turn: string, after: number) {
  try {
    const path = locate(thread, hint)
    if (!path) return false
    const file = openSync(path, 'r')
    try {
      const size = fstatSync(file).size
      const buf = Buffer.alloc(Math.min(size, 128 * 1024))
      let n = readSync(file, buf, 0, buf.length, 0)
      const head = buf.subarray(0,n).indexOf(10)
      if (head < 0) return false
      const meta = JSON.parse(buf.toString('utf8',0,head))
      if (meta.type !== 'session_meta' || meta.payload?.id !== thread) return false
      if (size > buf.length) n = readSync(file, buf, 0, buf.length, size - buf.length)
      const lines = buf.toString('utf8',0,n).split('\n')
      // The first line is metadata or a partial line. The last may be incomplete.
      for (let i = lines.length - 2; i > 0; i--) {
        if (!/"type":"(?:event_msg|token_usage_record)"/.test(lines[i].slice(0,160))) continue
        const row = JSON.parse(lines[i]), p = row.payload
        if (!safeId(p?.turn_id) || (p.thread_id && p.thread_id !== thread)) continue
        const start = row.type === 'event_msg' && p.type === 'task_started'
        if (!start && p.thread_id !== thread) {
          if (['turn_aborted','task_aborted','task_complete'].includes(p.type)) return false
          continue
        }
        const at = Date.parse(row.timestamp)
        return p.turn_id === turn && at > after && at <= Date.now() + 1000 &&
          (start || row.type === 'token_usage_record' ||
            (row.type === 'event_msg' && ['item_started','item_completed'].includes(p.type)))
      }
    } finally { closeSync(file) }
  } catch { /* A missing or rotated file is not sufficient evidence. */ }
  return false
}

function firstOutput(c: Cursor, time: number, kind: 'estimate' | 'upperBound') {
  if (!c.turn || c.ended || c.firstRequestDone || c.delay?.turn === c.turn ||
      !c.startedAt || !count(time) || time <= c.startedAt || time > Date.now() + 1000) return
  c.delay = { turn: c.turn, at: time, ms: time - c.startedAt, kind }
}

function currentEvent(at: number, now = Date.now()) {
  return at <= now + 1000 && now - at < maxWaitMs
}
function readLine(c: Cursor, thread: string, line: Buffer) {
  // A bounded header is enough to pair shell IDs and reject mixed samples. Skip wire bodies.
  const prefix = line.toString('utf8', 0, 280)
  if (prefix.includes('"type":"response_item"')) {
    if (c.verified && c.turn && !c.ended && c.activity && /"payload":\{"type":"(?:custom_tool|function)_call/.test(prefix)) {
      const at = Date.parse(/"timestamp":"([^"]+)"/.exec(prefix)?.[1] ?? '')
      if (currentEvent(at)) c.activity.wire(line.toString('utf8', 0, 768), at)
    }
    if (c.verified && /"payload":\{"type":"(?:custom_tool_call|function_call|web_search_call|computer_call|image_generation_call)"/.test(prefix)) {
      c.mixed = true
      const ts = /"timestamp":"([^"]+)"/.exec(prefix)?.[1]
      if (ts) firstOutput(c, Date.parse(ts), 'upperBound')
    }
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
  const at = Date.parse(record.timestamp)
  if (!Number.isFinite(at)) return
  if (record.type === 'turn_context') {
    if (typeof p.model === 'string') switchGroup(c, p.model, c.tier, at)
    return
  }
  if (at < c.since && p.type !== 'thread_settings_applied') return
  if (record.type === 'token_usage_record') {
    if (!c.turn || c.ended || p.turn_id !== c.turn) return
    if (typeof p.model === 'string') switchGroup(c, p.model, c.tier, at)
    const usage = usageOf(p.usage)
    const totals = usageOf(p.turn_token_usage)
    if (typeof p.response_id === 'string' && p.response_id.length && usage) {
      if (c.seen.has(p.response_id)) return
      c.seen.add(p.response_id)
      c.requests = c.seen.size
      c.sum = addUsage(c.sum, usage)
      if (usage.output_tokens) {
        c.firstUsageAt ??= at
        c.recentUsage = [...c.recentUsage, at].slice(-2)
      }
    }
    if (totals) c.usage = totals
    else if (usage && p.response_id) c.usage = undefined
    c.output = c.usage?.output_tokens ?? c.sum?.output_tokens
    finishRequest(c, p.usage)
    return
  }
  if (record.type !== 'event_msg') return
  if (c.turn && !c.ended && c.activity && (!p.turn_id || p.turn_id === c.turn) &&
      at >= (c.startedAt ?? 0) && currentEvent(at)) c.activity.event(p, at)
  switch (p.type) {
    case 'thread_settings_applied': {
      const settings = p.thread_settings
      switchGroup(c, typeof settings?.model === 'string' ? settings.model : c.model,
        typeof settings?.service_tier === 'string' ? settings.service_tier : undefined, at)
      break
    }
    case 'task_started':
      c.rates = []
      c.rejected = 0
      c.firstUsageAt = undefined
      c.recentUsage = []
      c.gapAt = undefined
      c.usage = c.sum = c.requests = undefined
      c.seen.clear()
      c.pluginCalls.clear()
      c.pluginTokens = 0
      c.startedAt = at
      c.turn = safeId(p.turn_id) ? p.turn_id : undefined
      c.activity = c.turn && c.trackOperations ? new ActivityTrace() : undefined
      c.output = c.window = undefined
      c.ended = c.firstRequestDone = c.mixed = false
      break
    case 'item_started':
    case 'item_completed': {
      if (!c.turn || c.ended || p.turn_id !== c.turn) break
      const item = p.item
      if (p.type === 'item_completed' && item?.type === 'McpToolCall' &&
          item.pluginId === 'codex-progress@local-task-monitor' && item.server === 'progress' &&
          ['progress_sync','progress_status','progress_open'].includes(item.tool) &&
          item.status === 'completed' && !item.result?.isError && !c.pluginCalls.has(item.id)) {
        c.pluginCalls.add(item.id)
        const reply = item.result?.content?.[0]
        c.pluginTokens = item.arguments && reply?.type === 'text' && typeof reply.text === 'string'
          ? addEstimate(c.pluginTokens, JSON.stringify(item.arguments), reply.text) : undefined
      }
      if (p.item?.type === 'AgentMessage' && ['commentary','final_answer'].includes(p.item.phase)) {
        const start = p.started_at_ms, end = p.completed_at_ms
        if (count(start) && start <= at + 1000 && (p.type === 'item_started' || end > start))
          firstOutput(c, start, 'estimate')
        if (p.type === 'item_started') break
        if (c.window) c.mixed = true
        if (!count(start) || !count(end) || start < c.startedAt! || end > at + 1000 || end <= start) {
          c.mixed = true
          break
        }
        // Per-message counts exclude neighbouring tool calls even in a mixed request.
        const kind = p.item.phase === 'final_answer' ? 'final' : 'progress'
        const body = sample(p.content_token_count, start, end)
        if (body) recordBody(c, body, kind)
        c.window = { turn: c.turn, start, end, kind, counted: p.content_token_count != null }
      } else if (p.type === 'item_completed' && !['Reasoning','UserMessage','HookPrompt'].includes(p.item?.type)) {
        c.mixed = true
      }
      break
    }
    case 'token_count':
      if (c.turn && !c.ended && (!p.turn_id || p.turn_id === c.turn) && p.info?.last_token_usage)
        finishRequest(c, p.info.last_token_usage)
      break
    case 'task_complete':
    case 'turn_aborted':
    case 'task_aborted':
      if (!c.turn || p.turn_id !== c.turn) break
      c.ended = true
      c.activity = undefined
      c.ends.push({turn: c.turn, at, interrupted: p.type !== 'task_complete'})
      if (c.ends.length > 64) c.ends.shift()
      if (count(p.time_to_first_token_ms) && p.time_to_first_token_ms > 0)
        c.delay = { turn: c.turn, at, ms: p.time_to_first_token_ms, kind: 'actual' }
      c.window = undefined
      break
  }
}

function finishRequest(c: Cursor, usage: { output_tokens?: number; reasoning_output_tokens?: number } | undefined) {
  const w = c.window
  if (w && !w.counted && !c.mixed && w.turn === c.turn &&
      count(usage?.output_tokens) && count(usage?.reasoning_output_tokens)) {
    const body = sample(usage.output_tokens - usage.reasoning_output_tokens, w.start, w.end)
    if (body) recordBody(c, body, w.kind)
  }
  c.firstRequestDone = true
  c.window = undefined
  c.mixed = false
}

function cursor(file: string, settings: Settings, hint?: string): Cursor {
  return { filter: settings.filter, since: Date.now()-settings.days*day, days: settings.days, seen: new Set(),
    pluginCalls: new Set(), groupAt: 0, file, hint, pos: 0, tail: Buffer.alloc(0), verified: false, skip: false, ends: [], rates: [], rejected: 0, recentUsage: [] }
}
// A long transcript may take many bounded metric reads to replay. While behind,
// use a small, forward-only tail for the workshop. Require both IDs on every
// item: unscoped wire records and inferred turn boundaries are unsafe here.
function readRecent(c: Cursor, file: number, size: number, thread: string, turn: string, since: number) {
  if (c.recent?.turn !== turn || size < c.recent.pos)
    c.recent = { turn, pos: 0, trace: new ActivityTrace() }
  const recent = c.recent
  if (recent.seen === size || !recent.trace) return
  recent.seen = size
  const begin = Math.max(recent.pos, size - 128 * 1024)
  const buf = Buffer.allocUnsafe(size - begin)
  const n = readSync(file, buf, 0, buf.length, begin)
  const bytes = buf.subarray(0, n)
  let start = begin !== recent.pos ? bytes.indexOf(10) + 1 : 0
  if (!start && begin !== recent.pos) return
  const now = Date.now()
  for (let end; (end = bytes.indexOf(10, start)) !== -1; start = end + 1) {
    const header = bytes.toString('utf8', start, Math.min(end, start + 360))
    if (!header.includes('"type":"event_msg"')) continue
    let record
    try { record = JSON.parse(bytes.toString('utf8', start, end)) } catch { continue }
    const p = record?.payload
    const at = Date.parse(record?.timestamp)
    if (record?.type !== 'event_msg' || !p || !Number.isFinite(at) || at < since || (p.thread_id && p.thread_id !== thread)) continue
    if ((p.type === 'task_started' && p.turn_id && p.turn_id !== turn) ||
        (p.turn_id === turn && ['task_complete','task_aborted','turn_aborted'].includes(p.type))) {
      recent.trace = undefined
      break
    }
    if (p.thread_id === thread && p.turn_id === turn && currentEvent(at, now))
      recent.trace.event(p, at)
  }
  recent.pos = begin + start
}
function advance(thread: string, settings: Settings, hint?: string, live?: {turn:string; since:number}) {
  let c = cursors.get(thread)
  if (!c || c.hint !== hint || c.filter !== settings.filter || c.days !== settings.days) {
    if (!hint && (lookup.get(thread) ?? 0) > Date.now()) return
    const file = locate(thread, hint)
    if (!file) {
      if (lookup.size > 32) lookup.clear()
      lookup.set(thread, Date.now() + 5000)
      return
    }
    if (cursors.size >= 12) cursors.delete(cursors.keys().next().value!)
    c = cursor(file, settings, hint)
    cursors.set(thread, c)
  }
  const file = openSync(c.file, 'r')
  try {
    const { size, ino } = fstatSync(file)
    if (size < c.pos || (c.ino !== undefined && c.ino !== ino)) {
      c = cursor(c.file, settings, hint)
      cursors.set(thread, c)
    }
    c.ino = ino
    c.trackOperations = settings.pets.enabled
    if (!c.trackOperations) c.activity = undefined
    else if (c.turn && !c.ended) c.activity ??= new ActivityTrace()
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
    if (c.pos < size) {
      if (c.verified && live) {
        try { readRecent(c, file, size, thread, live.turn, live.since) }
        catch { c.recent = undefined } // Optional feedback must never block metrics.
      } else c.recent = undefined
      return null
    }
    c.recent = undefined
    return c.verified ? c : undefined
  } finally { closeSync(file) }
}

// A stale or partly replayed cursor must never replace a more recent value
// written by another MCP process. Both metrics advance independently.
function mergeReadings(settings: Settings, previous: Readings = {}, incoming?: Readings): Readings {
  const since = Date.now()-settings.days*day
  const reset = (incoming?.groupAt ?? 0) > (previous.groupAt ?? 0) ||
    (previous.filter ?? true) !== settings.filter
  if (reset) previous = { delay: previous.delay }
  const latest = (incoming?.answer?.at ?? 0) >= (previous.answer?.at ?? 0)
  const source = incoming && latest ? incoming : previous
  let { answer, delay } = previous
  const rejectedAt = Math.max(previous.rejectedAt ?? 0, incoming?.rejectedAt ?? 0)
  // On upgrade, replay can invalidate a newer, unscreened v1.0.1 cache entry.
  if (answer && (answer.at < since || (settings.filter && (answer.durationMs < minBodyMs ||
      (!answer.screened && rejectedAt >= answer.at))))) answer = undefined
  if (delay && delay.at < since) delay = undefined
  if (incoming?.answer && incoming.answer.at >= since && (incoming.answer.at > (answer?.at ?? 0) ||
      (answer && !answer.screened && settings.filter && incoming.answer.at === answer.at))) answer = incoming.answer
  if (incoming?.delay && incoming.delay.at >= since && (incoming.delay.at > (delay?.at ?? 0) ||
      (delay && incoming.delay.turn === delay.turn && incoming.delay.kind === 'actual' && delay.kind !== 'actual')))
    delay = incoming.delay
  return { answer, delay, rejectedAt: rejectedAt >= since ? rejectedAt : undefined,
    rejectReason: rejectedAt >= since && rejectedAt > (answer?.at ?? 0) ? (rejectedAt === incoming?.rejectedAt ? incoming.rejectReason : previous.rejectReason) : undefined,
    filter: settings.filter, group: source.group, groupAt: source.groupAt,
    bodies: source.bodies?.filter(b => b.at >= since).slice(-29) }
}

export function snapshot(store: Store, thread: string): Snapshot {
  const settings = store.settings()
  let state = store.read(thread, settings)
  let groupAt = 0
  let active: Cursor | undefined
  let pendingTrace: ActivityTrace | undefined
  const metrics = state.metrics
  metrics.usage = state.hookUsage
  metrics.requests = state.hookRequests || undefined
  metrics.partial = !!metrics.usage
  let turn = state.turn && !retired(state, state.turn) ? state.turn : state.taskTurn
  let readings = mergeReadings(settings, state.readings)
  try {
    const live = settings.pets.enabled && state.task && !state.task.endedAt && !state.stopped &&
      state.taskTurn && state.taskTurn === turn
      ? {turn:state.taskTurn, since:state.task.startedAt} : undefined
    const c = advance(thread, settings, state.transcript, live)
    if (c === null && live) {
      const recent = cursors.get(thread)?.recent
      if (recent?.turn === live.turn) pendingTrace = recent.trace
    }
    metrics.reading = c === null ? 'pending' : c ? 'ready' : 'unavailable'
    if (c) {
      readings = mergeReadings(settings, readings, c)
      groupAt = c.groupAt
      if (JSON.stringify(readings) !== JSON.stringify(state.readings)) {
        try {
          const saved = store.change(thread, current => {
            current.readings = mergeReadings(settings, current.readings, readings)
          })
          readings = saved.readings!
        } catch { /* A busy cache must not hide a valid sample from this poll. */ }
      }
      if ((!c.turn || !retired(state,c.turn)) &&
        (!turn || turn === c.turn || state.stopped || (c.startedAt ?? 0) > (state.hooksAt ?? 0))) {
        turn = c.turn ?? turn
        if (turn && turn === c.turn) active = c
        metrics.model = c.model ?? metrics.model
        metrics.tier = c.tier
        const same = state.turn === c.turn
        const fallback = same ? state.hookUsage : undefined
        metrics.usage = c.usage ?? (c.sum && (c.requests ?? 0) >= (same ? state.hookRequests ?? 0 : 0) ? c.sum : fallback)
        metrics.requests = c.requests ?? (same ? state.hookRequests || undefined : undefined)
        metrics.partial = !c.usage && !!metrics.usage
        metrics.outputTokens = metrics.usage?.output_tokens ?? c.output ?? (same ? metrics.outputTokens : undefined)
        if (!same || c.ended) metrics.measuring = false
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
  // Limit the view only. The persisted, screened window is still available
  // when switching back, and the browser never needs opaque turn IDs.
  const bodies = readings.bodies?.length ? readings.bodies : readings.answer ? [readings.answer] : []
  const current = bodies.filter(b => b.turn === turn)
  const selected = settings.turnOnly ? current : bodies
  const answer = settings.turnOnly ? current.at(-1) : readings.answer
  const delay = !settings.turnOnly || readings.delay?.turn === turn ? readings.delay : undefined
  metrics.currentBodies = current.length
  const requestSince = state.turn === turn ? state.requestTurnAt ?? active?.startedAt : undefined
  const cutoff = Math.max(groupAt, readings.groupAt ?? 0)
  metrics.history = metrics.history.filter(s => s.at >= cutoff &&
    (!settings.turnOnly || (requestSince != null && s.at - s.durationMs >= requestSince)))
  const recentRequest = metrics.history.at(-1)
  metrics.requestInTurn = requestSince != null && !!recentRequest &&
    recentRequest.at - recentRequest.durationMs >= requestSince
  if (active?.startedAt) {
    metrics.pluginTokens = active.pluginTokens
    const startedAt = Math.max(active.startedAt, active.groupAt)
    const sameTurn = state.turn === active.turn
    const request = metrics.history.at(-1)
    const requestCurrent = sameTurn && metrics.requestInTurn && !!request && request.at >= startedAt
    const lastHookAt = sameTurn ? state.hooksAt : undefined
    // A transcript entry may arrive before PostModelRequest. Allow five seconds for it.
    // After a successful pair, require two later usage records to signal a gap.
    // Faster requests must not keep restarting the grace period during a gap.
    const beforeLast = active.recentUsage.at(-2)
    if (!requestCurrent || beforeLast == null || beforeLast <= request.at + 1000) {
      active.gapAt = undefined
    } else if (!active.gapAt || active.gapAt <= request.at + 1000) {
      active.gapAt = beforeLast
    }
    const missingSince = requestCurrent ? active.gapAt : active.firstUsageAt
    const missing = missingSince != null && Date.now()-missingSince >= 5000
    metrics.timing = {
      startedAt, ended: !!active.ended, bodyCurrent: !!answer && answer.turn === turn && answer.at >= startedAt,
      requestCurrent, rejected: active.rejected, lastHookAt, missing,
    }
    if (missing) metrics.measuring = false
  }
  if (answer && !(answer.model && metrics.model && answer.model !== metrics.model)) {
    metrics.model ??= answer.model
    metrics.tier ??= answer.tier
    metrics.bodies = selected.map(({ at,tokens,durationMs,speed }) => ({at,tokens,durationMs,speed}))
    const { at, tokens, durationMs, speed } = answer
    metrics.answer = { at, tokens, durationMs, speed }
    metrics.answerKind = answer.kind
    metrics.answerPrevious = metrics.reading !== 'ready' || answer.turn !== turn || (readings.rejectedAt ?? 0) > at
  }
  if (delay) {
    metrics.ttftMs = delay.ms
    metrics.ttftKind = delay.kind
    metrics.ttftPrevious = metrics.reading !== 'ready' || delay.turn !== turn
  }
  if (metrics.measuring && state.request && !state.stopped && state.turn === turn)
    metrics.requestStartedAt = state.request.start
  const taskCurrent = !state.taskTurn || !turn || state.taskTurn === turn
  const trace = metrics.reading === 'pending' ? pendingTrace : metrics.reading === 'ready' ? active?.activity : undefined
  const activity = settings.pets.enabled && taskCurrent && state.task && !(state.stopped && state.turn === turn)
    ? trace?.view(state.task, Date.now()) ?? null : null
  return { task: panelTask(state.task), taskCurrent, activity, overhead: state.overhead, metrics, revision: state.revision, settings, release: store.release(),
    rejected: active?.rejected ? readings.rejectReason : undefined }
}
