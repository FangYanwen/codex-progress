import type { Sample } from '../shared/types'
import type { State } from './storage'

export function count(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
}

export function sample(tokens: unknown, started: unknown, ended: unknown): Sample | undefined {
  if (!count(tokens) || !tokens || !count(started) || !count(ended)) return
  const durationMs = ended - started
  if (durationMs < 10 || durationMs > 24 * 3600000) return
  const speed = Math.round(tokens * 10000 / durationMs) / 10
  if (speed <= 0 || !Number.isFinite(speed)) return
  return { at: ended, durationMs, tokens, speed }
}

export interface HookEvent {
  hook_event_name: string
  thread_id?: string
  session_id: string
  turn_id: string
  request_id?: string
  attempt_number?: number
  agent_id?: string
  agent_type?: string
  kind?: string
  model?: string
  transcript_path?: string
  status?: string
  token_usage?: { output_tokens?: number }
}

export function meter(state: State, e: HookEvent, now: number) {
  // The provider's request id is opaque and may contain punctuation.
  if (typeof e.request_id !== 'string' || !e.request_id.trim() || e.request_id.length > 512 ||
    !count(e.attempt_number) || e.attempt_number < 1) return
  const key = JSON.stringify([e.turn_id, e.request_id, e.attempt_number])
  if (state.recentKeys?.includes(key)) return
  const m = state.metrics
  if (e.hook_event_name === 'PreModelRequest') {
    if (state.request?.key === key) return
    if (state.turn !== e.turn_id) {
      m.outputTokens = undefined
      m.ttftMs = undefined
    }
    state.turn = e.turn_id
    state.hooksAt = now
    state.stopped = false
    if (typeof e.model === 'string') m.model = e.model.slice(0, 100)
    m.hooksSeen = true
    m.measuring = true
    state.request = { key, start: now }
    return
  }
  // A late, cancelled or duplicated callback must not complete the next attempt.
  if (state.request?.key !== key || state.turn !== e.turn_id) return
  const start = state.request.start
  state.recentKeys = [...state.recentKeys ?? [], key].slice(-64)
  state.request = undefined
  m.measuring = false
  if (e.status !== 'completed') return
  const s = sample(e.token_usage?.output_tokens, start, now)
  if (!s) return
  m.outputTokens = (m.outputTokens ?? 0) + s.tokens
  m.history = [...m.history, s].slice(-20)
}
