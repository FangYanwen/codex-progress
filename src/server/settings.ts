import { z } from 'zod'

const bool = z.boolean()
export const options = z.object({
  autoOpen: bool, timers: bool, collapse: bool, animation: bool, metric: z.enum(['average','latest','request']),
  window: z.union([z.literal(3), z.literal(5), z.literal(10)]), filter: bool, tokens: bool,
  interval: z.union([z.literal(1),z.literal(2),z.literal(3)]), theme: z.enum(['auto','light','dark']),
  compact: bool, days: z.union([z.literal(7), z.literal(14), z.literal(30)]), daily: bool,
}).strict()
