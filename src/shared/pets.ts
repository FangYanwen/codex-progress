// Member order is also the texture index. Old animal names stay confined to
// the preference reader, so existing settings are usable without a migration.
export const petIds = ['deepseek','gpt','gemini'] as const
export type PetId = (typeof petIds)[number]
export const crew: PetId[] = ['gpt','gemini','deepseek']
export interface PetPreferences {
  enabled: boolean
  members: PetId[]
  display: 'expanded'|'collapsed'
  lighting: 'auto'|'light'|'dark'
  environmentAnimation: boolean
  dialogue: boolean
  mouseInteraction: boolean
  easterEggs: boolean
  festivals: boolean
}
export const petDefaults: PetPreferences = {
  enabled: true, members: [...crew], display: 'expanded', lighting: 'auto',
  environmentAnimation: true, dialogue: true, mouseInteraction: true, easterEggs: true, festivals: true,
}
const legacy: Record<string,PetId> = {
  dragon:'gpt', fox:'gemini', whale:'deepseek',
}
export function isPet(value: unknown): value is PetId {
  return typeof value === 'string' && petIds.includes(value as PetId)
}
export function studioPreferences(saved?: Partial<PetPreferences> & {defaultPet?:string}): PetPreferences {
  const s = { ...petDefaults, members:[...crew] }
  if (!saved) return s
  const first = legacy[saved.defaultPet ?? '']
  const selected = Array.isArray(saved.members) ? [...new Set(saved.members.filter(isPet))] : []
  if (selected.length) s.members = selected
  else if (!saved.members?.length && isPet(first)) s.members = [first,...crew.filter(id=>id!==first)]
  if (saved.display === 'collapsed') s.display = 'collapsed'
  if (saved.lighting === 'light'||saved.lighting === 'dark') s.lighting = saved.lighting
  for (const k of ['enabled','environmentAnimation','dialogue','mouseInteraction','easterEggs','festivals'] as const)
    if (typeof saved[k] === 'boolean') s[k] = saved[k]
  return s
}
export type PetAction =
  | {type:'assign'; taskId:string; startedAt:number; pet:PetId|'auto'}
  | {type:'preferences'; changes:Partial<PetPreferences>}
