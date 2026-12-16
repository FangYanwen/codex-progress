import type { State } from './storage'

// Opaque IDs need not sort in creation order. Keep a bounded set so a retry
// cannot re-activate the previous turn, even between two MCP processes.
const limit = 32

export function retired(state: State, turn: string) {
  return state.retiredTurns?.includes(turn) === true
}

export function observeTurn(state: State, turn: string) {
  const previous = [state.turn, state.taskTurn].filter((id): id is string =>
    !!id && id !== turn && !retired(state, id))
  if (previous.length) state.retiredTurns = [...new Set([...(state.retiredTurns ?? []), ...previous])].slice(-limit)
}

export function syncTurn(state: State, reported: string | undefined, start: boolean, taskId: string, confirmed = false) {
  const hookTurn = state.turn && !state.stopped && !retired(state, state.turn) ? state.turn : undefined
  const live = confirmed ? reported : hookTurn
  const turn = reported ?? live ?? state.taskTurn
  const switched = !!turn && !!state.taskTurn && turn !== state.taskTurn
  if (turn && (retired(state, turn) || (live && turn !== live)))
    throw Error('该轮次已切换，已保留当前任务')
  // With hooks disabled a new plan establishes the next turn. A different
  // turn can explicitly resume an interrupted task, never rewrite a live one.
  if (switched && !start && !live && !state.task?.endedAt)
    throw Error('无法确认新轮次，请从当前轮次开始任务')
  // An unseen turn ID alone is not proof that a displaced plan is new.
  // A fresh Hook can confirm a genuine restart using the same task ID.
  if (start && !(switched && live === turn) &&
      (state.replacedTasks?.includes(taskId) || (switched && state.task?.id === taskId && !state.task.endedAt)))
    throw Error('任务已替换或正在进行，请使用新的任务 ID')
  return turn
}

export function bindTask(state: State, turn: string | undefined, taskId: string) {
  if (turn) observeTurn(state, turn)
  if (turn && state.turn && turn !== state.turn) {
    // A new plan can arrive without a Pre when request hooks are disabled.
    state.turn = undefined
    state.requestTurnAt = undefined
    state.request = undefined
    state.hookUsage = undefined
    state.hookRequests = 0
    state.metrics.outputTokens = undefined
    state.stopped = false
    state.metrics.measuring = false
  }
  if (turn !== state.taskTurn) state.replacedTasks = undefined
  else if (state.task && taskId !== state.task.id)
    state.replacedTasks = [...(state.replacedTasks ?? []), state.task.id].slice(-limit)
  state.taskTurn = turn
}
