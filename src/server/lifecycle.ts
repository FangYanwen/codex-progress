import type { State } from './storage'

// A completed model turn cannot prove that unfinished work succeeded.
export function stopTask(state: State, turn: string, interrupted: boolean, at: number) {
  if (state.taskTurn && state.taskTurn !== turn) return
  const task = state.task
  if (!task || task.endedAt || at < task.updatedAt) return
  for (const step of task.steps) {
    if (step.status !== 'in_progress') continue
    step.status = 'interrupted'
    step.endedAt = at
    if (!interrupted) step.reason = '本轮已结束，等待继续'
  }
  task.endedAt = at
  task.updatedAt = at
  state.revision++
}
