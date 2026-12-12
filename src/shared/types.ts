export const states = ['pending','in_progress','completed','blocked','failed','interrupted'] as const
export type StepStatus = typeof states[number]
export interface StepInput { id: string; title: string; status: StepStatus; reason?: string }
export interface Step extends StepInput { startedAt?: number; endedAt?: number }
export interface Task {
  id: string
  steps: Step[]
  startedAt: number
  endedAt?: number
  updatedAt: number
}
export interface Sample { at: number; tokens: number; durationMs: number; speed: number }
export interface Metrics {
  model?: string
  tier?: string
  outputTokens?: number
  ttftMs?: number
  answer?: Sample
  history: Sample[]
  measuring: boolean
  hooksSeen: boolean
  reading: 'ready' | 'pending' | 'unavailable'
}
export interface Snapshot {
  task?: Task
  metrics: Metrics
  revision: number
}
export function emptyMetrics(): Metrics {
  return { history: [], measuring: false, hooksSeen: false, reading: 'pending' }
}
export const statusText: Record<StepStatus, string> = {
  completed: '已完成', in_progress: '进行中', pending: '待处理',
  blocked: '受阻', failed: '失败', interrupted: '已中断',
}
