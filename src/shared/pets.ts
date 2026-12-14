// These IDs are persisted. Display names, illustrations and dialogue stay in the panel bundle.
export const petIds = ['dragon', 'rabbit', 'fox', 'mushroom', 'whale', 'robotCat'] as const
export const stations = ['steam', 'library', 'sky', 'forest', 'ocean', 'cyber'] as const
export const stages = ['baby', 'advanced', 'mature'] as const
export type PetId = (typeof petIds)[number]
export type WorkstationId = (typeof stations)[number]
export type PetStage = (typeof stages)[number]
export const thresholds = [0, 1, 3, 5, 8, 12, 18, 25, 40, 60] as const
export function levelAt(count: number) {
  return thresholds.filter((t) => count >= t).length
}
export const stageAt = (level: number) => (level >= 8 ? 2 : level >= 4 ? 1 : 0)

export interface PetPreferences {
  enabled: boolean
  defaultPet: PetId
  display: 'expanded' | 'collapsed'
  workstation: WorkstationId | 'auto'
  dayNight: boolean
  environmentAnimation: boolean
  showLevel: boolean
  levelUpAnimation: boolean
  dialogue: boolean
  mouseInteraction: boolean
  easterEggs: boolean
  festivals: boolean
}
export const petDefaults: PetPreferences = {
  enabled: true,
  defaultPet: 'dragon',
  display: 'expanded',
  workstation: 'auto',
  dayNight: true,
  environmentAnimation: true,
  showLevel: true,
  levelUpAnimation: true,
  dialogue: true,
  mouseInteraction: true,
  easterEggs: true,
  festivals: true,
}
export interface PetProfile {
  completedTasks: number
  selectedStage: PetStage | 'auto'
}
export interface PetWorkshop {
  originalPet: PetId
  currentPet: PetId
  pieceId: PetId
  contributors: PetId[]
  settled: boolean
}
export interface PetCollection {
  profiles: Record<PetId, PetProfile>
  unlockedPieces: PetId[]
}
export function emptyCollection(): PetCollection {
  return {
    profiles: Object.fromEntries(
      petIds.map((id) => [id, { completedTasks: 0, selectedStage: 'auto' }])
    ) as Record<PetId, PetProfile>,
    unlockedPieces: [],
  }
}
export type PetAction =
  | { type: 'assign'; taskId: string; startedAt: number; pet: PetId }
  | { type: 'stage'; pet: PetId; stage: PetStage | 'auto' }
  | { type: 'preferences'; changes: Partial<PetPreferences> }
