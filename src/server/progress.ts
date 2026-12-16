import { z } from 'zod'
import { states, type Step, type StepInput, type Task } from '../shared/types'
import type { State, Store } from './storage'
import { recordCost } from './overhead'
import { bindTask, retired, syncTurn } from './turns'
import { confirmsTurn } from './transcript'

const id = z.string().regex(/^[a-zA-Z0-9_-]{1,80}$/)
// Retain the strict server limits without repeating them in the model schema.
const reason = z.string().trim().refine(s => s.length > 0 && s.length <= 350, '原因限 1–350 字')
const title = z.string().trim().refine(s => s.length > 0 && s.length <= 200, '标题限 1–200 字')
const change = z.object({
  id: z.string().refine(s => id.safeParse(s).success, '步骤 ID 无效'),
  status: z.enum(states), reason: reason.optional(),
}).strict()
const step = change.extend({ title })
const validLength = (items: unknown[]) => items.length >= 1 && items.length <= 100
export const syncSchema = {
  taskId: id,
  action: z.enum(['start','update']).optional(),
  steps: z.array(step).refine(validLength, '步骤限 1–100 项').optional(),
  changes: z.array(change).refine(validLength, '变更限 1–100 项').optional(),
  plan: z.array(title).refine(validLength, '计划限 1–100 项').optional(),
  done: z.number().refine(Number.isSafeInteger, '完成数应为整数').optional(),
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

function sequential(titles: string[], done: number): StepInput[] {
  return titles.map((title, i) => ({
    id: String(i+1), title, status: i < done ? 'completed' : i === done ? 'in_progress' : 'pending',
  }))
}

function expand(state: State, input: Sync, turn?: string): Sync {
  const { taskId, plan, done, steps, action, changes } = input
  if (!plan && done == null) return input
  if (steps || changes || action || (plan && done != null)) throw Error('plan、done、完整协议请分开使用')
  if (plan) return { taskId, action:'start', steps:sequential(plan,0) }
  const old = state.task
  if (!old || taskId !== old.id || (state.taskTurn && turn && state.taskTurn !== turn))
    throw Error('任务或轮次已切换，请检查任务 ID')
  if (!state.sequential || old.steps.some(s => !['pending','completed','in_progress'].includes(s.status)))
    throw Error('复杂任务请用 changes 或 update + steps')
  const completed = old.steps.filter(s => s.status === 'completed').length
  if (done == null || done < completed || done > old.steps.length) throw Error('完成数不能回退或超出计划')
  return { taskId, action:'update', steps:sequential(old.steps.map(s => s.title),done) }
}

function apply(state: State, reported: string | undefined, original: Sync, thread: string) {
  const confirmed = !!reported && !!state.turn && !state.stopped &&
    reported !== state.turn && !retired(state, reported) &&
    confirmsTurn(thread, state.transcript, reported, Math.max(state.hooksAt ?? 0, state.task?.updatedAt ?? 0))
  const turn = syncTurn(state, reported, !!original.plan || original.action === 'start', original.taskId, confirmed)
  const input = expand(state, original, turn)
  const items = input.changes ?? input.steps
  if (!items || (input.steps && input.changes) || (input.changes && input.action === 'start') ||
      (input.steps && !input.action)) throw Error('首次用 start + steps，更新用 changes 或 update + steps')
  if (new Set(items.map(s => s.id)).size !== items.length) throw Error('步骤 ID 必须唯一')
  if (items.some(s => ['blocked','failed'].includes(s.status) && !s.reason)) throw Error('受阻或失败时请说明原因')
  const old = state.task
  const restarted = input.action === 'start' && turn && state.taskTurn && turn !== state.taskTurn
  const current = old?.id === input.taskId && !restarted ? old : undefined
  if (!current && input.action !== 'start') throw Error('任务已切换，请勿覆盖其他任务')
  // Retried starts must not roll back later updates to the same task.
  if (current && input.action === 'start') {
    if (original.plan && (!state.sequential || original.plan.length !== current.steps.length ||
      original.plan.some((title,i) => title !== current.steps[i].title))) throw Error('改清单请用 update + steps')
    return false
  }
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
  if (current && current.steps.length === steps.length && state.taskTurn === turn &&
    steps.every((step, i) => {
      const prev = current.steps[i]
      return prev.id === step.id && prev.title === step.title &&
        prev.status === step.status && prev.reason === step.reason
    })) return false
  if (!current) {
    state.attempted = false
    state.overhead = undefined
  }
  state.sequential = !!original.plan || original.done != null
  const ended = steps.every(s => s.status === 'completed') ||
    (!steps.some(s => s.status === 'in_progress') && steps.some(s => ['failed','interrupted'].includes(s.status)))
  const task: Task = {
    id: input.taskId, steps, startedAt: current?.startedAt ?? now,
    updatedAt: now, endedAt: ended ? current?.endedAt ?? now : undefined,
  }
  if (current?.assignedPet) task.assignedPet = current.assignedPet
  bindTask(state, turn, task.id)
  state.task = task
  state.revision++
  return true
}

export function syncTask(store: Store, thread: string, turn: string | undefined, input: Sync) {
  let receipt!: { visible: boolean; shouldOpen?: boolean }
  store.change(thread, state => {
    const changed = apply(state, turn, input, thread)
    const settings = store.settings()
    const visible = store.visible(thread,settings.interval)
    if (visible && changed) state.attempted = true
    receipt = input.action === 'start' || input.plan
      ? { visible, shouldOpen: settings.autoOpen && !visible && !state.attempted && !state.task?.endedAt }
      : { visible }
    recordCost(state, 'sync', input, JSON.stringify(receipt), !!input.plan || input.done != null)
    if (!changed) return 'counters'
  })
  return receipt
}
export function taskStatus(store: Store, thread: string, state: State) {
  const settings = store.settings()
  const visible = store.visible(thread, settings.interval)
  const steps = state.task?.steps ?? []
  return { taskId: state.task?.id, revision: state.revision, completed: steps.filter(s => s.status === 'completed').length,
    total: steps.length, visible, shouldOpen: !!state.task && settings.autoOpen && !visible && !state.attempted && !state.task.endedAt }
}
