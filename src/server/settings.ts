import { z } from 'zod'
import { petIds, stages, stations } from '../shared/pets'

const bool = z.boolean()
const pet = z.enum(petIds)
const preferences = z.object({
  enabled:bool, defaultPet:pet, display:z.enum(['expanded','collapsed']), workstation:z.enum(['auto',...stations]),
  dayNight:bool, environmentAnimation:bool, showLevel:bool, levelUpAnimation:bool,
  dialogue:bool, mouseInteraction:bool, easterEggs:bool, festivals:bool,
}).strict()
export const petCommand = z.discriminatedUnion('type', [
  z.object({type:z.literal('assign'), pet, taskId:z.string().max(80), startedAt:z.number().int().positive()}).strict(),
  z.object({type:z.literal('stage'), pet, stage:z.enum(['auto',...stages])}).strict(),
  z.object({type:z.literal('preferences'), changes:preferences.partial()}).strict(),
])
export const options = z.object({
  pets:preferences,
  autoOpen: bool, timers: bool, collapse: bool, animation: bool, metric: z.enum(['average','latest','request']),
  window: z.union([z.literal(3), z.literal(5), z.literal(10)]), filter: bool, tokens: bool,
  interval: z.union([z.literal(1),z.literal(2),z.literal(3)]), theme: z.enum(['auto','light','dark']),
  compact: bool, days: z.union([z.literal(7), z.literal(14), z.literal(30)]), daily: bool,
}).strict()
