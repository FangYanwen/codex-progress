import type { State } from './storage'

// Calibrated for short MCP JSON, not arbitrary conversational text. A run of
// punctuation often shares one token. Never keep the original input or receipt.
export function estimateText(text: string) {
  let cost = 0
  for (const [word] of text.matchAll(/[a-zA-Z]+|[0-9]{1,3}|[\p{Script=Han}]+|[^\p{L}\p{N}\s]+|\s+|./gu)) {
    if (/^[a-zA-Z]/.test(word)) cost += Math.ceil(word.length / 9)
    else if (/^\p{Script=Han}/u.test(word)) cost += word.length * 0.71
    else if (/^\s/.test(word)) cost += 0.2
    else cost += Math.ceil(word.length / 3)
  }
  return Math.round(cost)
}

// Use the same calibration for task counters and completed calls in the turn log.
export function addEstimate(total: number | undefined, json: string, receipt: string) {
  if (total == null || json.length > 4096 || /[^\x20-\x7e\p{Script=Han}，。！？、（）]/u.test(json+receipt) ||
      /[A-Za-z\d_-]{24,}/.test(json+receipt)) return undefined
  return total + estimateText(json) + estimateText(receipt)
}

// Count only successful calls to the three model-visible tools for this task.
// App reads, heartbeats and hook payloads are never passed to this function.
export function recordCost(state: State, kind: 'sync'|'status'|'open', args: object,
  receipt: string, light = false) {
  if (!state.task) return
  const count = state.overhead ??= { sync:0, light:0, open:0, status:0, bytes:0, estimate:0 }
  count[kind]++
  if (light) count.light++
  const json = JSON.stringify(args)
  count.bytes += Buffer.byteLength(json) + Buffer.byteLength(receipt)
  count.estimate = addEstimate(count.estimate, json, receipt)
}
