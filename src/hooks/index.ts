import { readFileSync } from 'node:fs'
import { basename } from 'node:path'
import { meter, type HookEvent } from '../server/metrics'
import { safeId, Store } from '../server/storage'
import { stopTask } from '../server/lifecycle'
import { retired } from '../server/turns'

function run() {
  const now = Date.now()
  const e: HookEvent = JSON.parse(readFileSync(0, 'utf8'))
  const { hook_event_name: name, turn_id: turn } = e
  const thread = e.thread_id ?? e.session_id
  if (!safeId(thread) || !safeId(turn) || e.agent_id || e.agent_type) return
  const request = name === 'PreModelRequest' || name === 'PostModelRequest'
  if (request && e.kind !== 'sampling') return
  if (!request && name !== 'Stop' && name !== 'Interrupt') return
  const store = new Store()
  try {
    store.change(thread, state => {
      if (retired(state, turn)) return false
      if (name === 'PostModelRequest' && state.turn !== turn) return false
      const current = state.turn && !retired(state, state.turn) ? state.turn : state.taskTurn
      if (!request && current && current !== turn) return false
      if (typeof e.transcript_path === 'string' && basename(e.transcript_path).endsWith('-' + thread + '.jsonl')) {
        state.transcript = e.transcript_path
      }
      if (request) {
        meter(state, e, now)
        if (state.turn === turn) state.hooksAt = now
      } else {
        state.stopped = true
        state.request = undefined
        state.metrics.measuring = false
        stopTask(state, turn, name === 'Interrupt', now)
      }
    })
  } finally { store.close() }
}

// Never echo request payloads or change whether Codex may continue the turn.
try { run() } catch { /* A missing or busy metrics store is non-blocking. */ }
process.stdout.write('{}\n')
