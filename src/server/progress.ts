import { z } from 'zod'
import { states, type Step, type Task } from '../shared/types'
import type { Store } from './storage'

const id = z.string().regex(/^[a-zA-Z0-9_-]{1,80}$/)
export const syncSchema = {
  taskId: id.describe('本次任务唯一英文短 ID。首次创建后沿用，下一项独立任务换新 ID。'),
  action: z.enum(['start','update']).describe('新任务用 start，同一任务的状态、范围变化用 update。'),
  steps: z.array(z.object({
    id, title: z.string().trim().min(1).max(200), status: z.enum(states),
    reason: z.string().trim().min(1).max(350).optional(),
  }).strict()).min(1).max(100).describe('按显示顺序发送最新完整清单，保留已有步骤 ID。blocked、failed 需要 reason。'),
}
export type Sync = z.infer<z.ZodObject<typeof syncSchema>>
export function syncTask(store: Store, thread: string, turn: string | undefined, input: Sync) {
  if (new Set(input.steps.map(s => s.id)).size !== input.steps.length) throw Error('步骤 ID 必须唯一')
  if (input.steps.some(s => ['blocked','failed'].includes(s.status) && !s.reason)) throw Error('受阻或失败时请说明原因')
  const now = Date.now()
  return store.change(thread, state => {
    const old = state.task
    const restarted = input.action === 'start' && old?.endedAt && turn && turn !== state.taskTurn
    const same = input.taskId === old?.id && !restarted
    if (!same && input.action !== 'start') throw Error('任务已切换，请勿覆盖其他任务')
    if (!same) state.attempted = false
    const before = new Map((same ? old!.steps : []).map(s => [s.id, s]))
    const steps = input.steps.map((item): Step => {
      const prev = before.get(item.id)
      const active = item.status === 'in_progress' || item.status === 'pending'
      return {
        ...item,
        startedAt: item.status === 'pending' ? undefined : prev?.startedAt ?? now,
        endedAt: active ? undefined : prev?.status === item.status ? prev.endedAt : now,
        reason: ['blocked','failed','interrupted'].includes(item.status) ? item.reason : undefined,
      }
    })
    const ended = steps.every(s => s.status === 'completed') ||
      (!steps.some(s => s.status === 'in_progress') && steps.some(s => ['failed','interrupted'].includes(s.status)))
    const task: Task = {
      id: input.taskId, steps, startedAt: same ? old!.startedAt : now,
      updatedAt: now, endedAt: ended ? (same ? old!.endedAt : undefined) ?? now : undefined,
    }
    state.task = task
    state.taskTurn = turn ?? (state.stopped ? undefined : state.turn)
    state.revision++
    if (store.visible(thread)) state.attempted = true
  })
}
export function taskStatus(store: Store, thread: string, state = store.read(thread)) {
  const visible = store.visible(thread)
  const steps = state.task?.steps ?? []
  return { taskId: state.task?.id, revision: state.revision, completed: steps.filter(s => s.status === 'completed').length,
    total: steps.length, visible, shouldOpen: !!state.task && !visible && !state.attempted && !state.task.endedAt }
}
