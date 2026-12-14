import { z } from 'zod'
import { states, type Step, type StepInput, type Task } from '../shared/types'
import type { Store } from './storage'

const id = z.string().regex(/^[a-zA-Z0-9_-]{1,80}$/)
const change = z.object({
  id, status: z.enum(states), reason: z.string().trim().min(1).max(350).optional(),
}).strict()
const step = change.extend({ title: z.string().trim().min(1).max(200) })
export const syncSchema = {
  taskId: id,
  action: z.enum(['start','update']).optional(),
  steps: z.array(step).min(1).max(100).optional(),
  changes: z.array(change).min(1).max(100).optional(),
}
export type Sync = z.infer<z.ZodObject<typeof syncSchema>>

// Apply a batch only to the task loaded inside the write transaction.
function mergeSteps(old: Task, changes: NonNullable<Sync['changes']>): StepInput[] {
  const patches = new Map(changes.map(item => [item.id, item]))
  const steps = old.steps.map(prev => {
    const patch = patches.get(prev.id)
    if (!patch) return prev
    patches.delete(prev.id)
    return { ...patch, title: prev.title }
  })
  if (patches.size) throw Error('未知步骤 ID，调整清单请用 update + steps')
  return steps
}

export function syncTask(store: Store, thread: string, turn: string | undefined, input: Sync) {
  const items = input.changes ?? input.steps
  if (!items || (input.steps && input.changes) || (input.changes && input.action === 'start') ||
      (input.steps && !input.action)) throw Error('首次用 start + steps，更新用 changes 或 update + steps')
  if (new Set(items.map(s => s.id)).size !== items.length) throw Error('步骤 ID 必须唯一')
  if (items.some(s => ['blocked','failed'].includes(s.status) && !s.reason)) throw Error('受阻或失败时请说明原因')
  return store.change(thread, state => {
    const old = state.task
    const restarted = input.action === 'start' && old?.endedAt && turn && turn !== state.taskTurn
    const current = old?.id === input.taskId && !restarted ? old : undefined
    if (!current && input.action !== 'start') throw Error('任务已切换，请勿覆盖其他任务')
    // Retried starts must not roll back later updates to the same task.
    if (current && input.action === 'start') return false
    const requested = input.steps ?? mergeSteps(current!, input.changes!)
    const before = new Map(current?.steps.map(s => [s.id, s]))
    const now = Date.now()
    const steps = requested.map((item): Step => {
      const prev = before.get(item.id)
      const active = item.status === 'in_progress' || item.status === 'pending'
      const running = prev?.status === 'in_progress' ? prev.runningSince ?? prev.startedAt : undefined
      const entered = item.status === 'in_progress'
      const legacy = prev?.elapsedMs == null && prev?.status === 'completed' && prev.startedAt &&
        prev.endedAt && prev.endedAt > prev.startedAt ? prev.endedAt - prev.startedAt : undefined
      let elapsedMs = prev?.elapsedMs ?? legacy
      if (running != null && !entered) elapsedMs = (elapsedMs ?? 0) + Math.max(0, now - running)
      return {
        ...item,
        elapsedMs: item.status === 'pending' ? undefined : elapsedMs,
        runningSince: entered ? running ?? now : undefined,
        startedAt: item.status === 'pending' ? undefined : prev?.startedAt ?? (entered ? now : undefined),
        endedAt: active ? undefined : prev?.status === item.status ? prev.endedAt : now,
        reason: ['blocked','failed','interrupted'].includes(item.status) ? item.reason : undefined,
      }
    })
    const taskTurn = turn ?? (state.stopped ? undefined : state.turn)
    if (current && current.steps.length === steps.length && state.taskTurn === taskTurn &&
      steps.every((step, i) => {
        const prev = current.steps[i]
        return prev.id === step.id && prev.title === step.title &&
          prev.status === step.status && prev.reason === step.reason
      })) return false
    if (!current) state.attempted = false
    const ended = steps.every(s => s.status === 'completed') ||
      (!steps.some(s => s.status === 'in_progress') && steps.some(s => ['failed','interrupted'].includes(s.status)))
    const task: Task = {
      id: input.taskId, steps, startedAt: current?.startedAt ?? now,
      updatedAt: now, endedAt: ended ? current?.endedAt ?? now : undefined,
    }
    state.task = task
    state.taskTurn = taskTurn
    state.revision++
    if (store.visible(thread)) state.attempted = true
  })
}
export function taskStatus(store: Store, thread: string, state = store.read(thread)) {
  const visible = store.visible(thread)
  const steps = state.task?.steps ?? []
  return { taskId: state.task?.id, revision: state.revision, completed: steps.filter(s => s.status === 'completed').length,
    total: steps.length, visible, shouldOpen: !!state.task && store.settings().autoOpen && !visible && !state.attempted && !state.task.endedAt }
}
