import type { Store } from './storage'
import type { PetAction } from '../shared/pets'
import type { Task } from '../shared/types'

// v1.3 processes may still be completing a task. Do not repurpose or rewrite
// their per-task settlement object. The panel only receives the fields it uses.
export function panelTask(task?: Task): Task | undefined {
  if (!task) return
  const { workshop, ...data } = task as Task & { workshop?:unknown }
  return data
}

// A local cast override is scoped to a task instance, never to the next
// task with the same short ID. It changes no timer, status or revision.
export function petAction(store: Store, thread: string, action: PetAction) {
  if (action.type === 'preferences') return { settings: store.configure({}, action.changes) }
  const current = store.change(thread, state => {
    const task = state.task
    if (!store.settings().pets.enabled || !task || task.id !== action.taskId ||
      task.startedAt !== action.startedAt || task.endedAt ||
      (state.taskTurn && state.turn && state.turn !== state.taskTurn)) throw Error('任务已结束或已切换')
    if ((task.assignedPet ?? 'auto') === action.pet) return false
    if (action.pet === 'auto') delete task.assignedPet
    else task.assignedPet = action.pet
  })
  return { task:panelTask(current.task) }
}