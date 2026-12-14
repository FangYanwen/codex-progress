import type { Store } from './storage'
import type { Task } from '../shared/types'
import { levelAt, stages, stageAt, type PetAction, type PetPreferences } from '../shared/pets'

// Called inside the same BEGIN IMMEDIATE transaction as progress_sync. The saved
// task instance carries the receipt even if a finished plan is amended later.
export function advanceWorkshop(store: Store, prefs: PetPreferences, previous: Task | undefined, task: Task) {
  const before = previous?.id === task.id && previous.startedAt === task.startedAt ? previous : undefined
  task.workshop = before?.workshop
  if (!prefs.enabled || task.workshop?.settled) return
  if (!before) {
    const pet = prefs.defaultPet
    task.workshop = { originalPet: pet, currentPet: pet, pieceId: pet, contributors: [], settled: false }
    // A plan imported with completed rows is not evidence that a pet did that work.
    return
  }
  const w = task.workshop
  if (!w) return // No retroactive awards for older clients or tasks started with the workshop off.
  const prior = new Map(before.steps.map((s) => [s.id, s.status]))
  const completed = task.steps.some(
    (s) => s.status === 'completed' && prior.has(s.id) && prior.get(s.id) !== 'completed'
  )
  if (completed && !w.contributors.includes(w.currentPet)) w.contributors.push(w.currentPet)
  if (!w.contributors.length || !task.steps.length || !task.steps.every((s) => s.status === 'completed'))
    return
  const collection = store.collection()
  for (const pet of w.contributors) collection.profiles[pet].completedTasks++
  if (!collection.unlockedPieces.includes(w.pieceId)) collection.unlockedPieces.push(w.pieceId)
  store.writeCollection(collection)
  w.settled = true
}

export function petAction(store: Store, thread: string, action: PetAction) {
  if (action.type === 'preferences') return { settings: store.configure({}, action.changes) }
  if (action.type === 'stage') {
    // No thread write or extension of task retention for cosmetic changes.
    store.change(thread, () => {
      const data = store.collection()
      const profile = data.profiles[action.pet]
      if (action.stage !== 'auto' && stages.indexOf(action.stage) > stageAt(levelAt(profile.completedTasks)))
        throw Error('形态尚未解锁')
      profile.selectedStage = action.stage
      store.writeCollection(data)
      return false
    })
    return { collection: store.collection() }
  }
  const current = store.change(thread, (state) => {
    const t = state.task
    if (
      !store.settings().pets.enabled ||
      !t?.workshop ||
      t.id !== action.taskId ||
      t.startedAt !== action.startedAt ||
      t.endedAt ||
      (state.taskTurn && state.turn && state.turn !== state.taskTurn)
    )
      throw Error('任务已结束或已切换')
    if (t.workshop.currentPet === action.pet) return false
    t.workshop.currentPet = action.pet
    // Cosmetics are not real task progress. Do not increment revision, change steps or bump task timers.
  })
  return { task: current.task }
}
