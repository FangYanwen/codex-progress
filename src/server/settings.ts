import { z } from 'zod'
import { petIds } from '../shared/pets'

const bool = z.boolean()
const preferences = z.object({
  enabled:bool, display:z.enum(['expanded','collapsed']), lighting:z.enum(['auto','light','dark']),
  members:z.array(z.enum(petIds)).min(1).max(petIds.length).refine(ids=>new Set(ids).size===ids.length,'不能重复点名'),
  environmentAnimation:bool, dialogue:bool, mouseInteraction:bool, easterEggs:bool, festivals:bool,
}).strict()
export const petCommand = z.discriminatedUnion('type', [
  z.object({type:z.literal('assign'), pet:z.enum(['auto',...petIds]), taskId:z.string().max(80), startedAt:z.number().int().positive()}).strict(),
  z.object({type:z.literal('preferences'), changes:preferences.partial()}).strict(),
])
export const options = z.object({
  pets:preferences,
  autoOpen: bool, timers: bool, collapse: bool, animation: bool, metric: z.enum(['average','latest','request']),
  window: z.union([z.literal(3), z.literal(5), z.literal(10)]), filter: bool, turnOnly: bool, tokens: bool,
  interval: z.union([z.literal(1),z.literal(2),z.literal(3)]), theme: z.enum(['auto','light','dark']),
  compact: bool, days: z.union([z.literal(7), z.literal(14), z.literal(30)]), daily: bool,
}).strict()
