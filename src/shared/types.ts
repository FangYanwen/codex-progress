import type { Operation } from './activity'
import { petDefaults, type PetId } from './pets'
export const states = ['pending','in_progress','completed','blocked','failed','interrupted'] as const
export type StepStatus = typeof states[number]
export interface StepInput { id: string; title: string; status: StepStatus; reason?: string }
export interface Step extends StepInput { elapsedMs?: number; runningSince?: number; startedAt?: number; endedAt?: number }
export interface Task {
  assignedPet?: PetId
  id: string
  steps: Step[]
  startedAt: number
  endedAt?: number
  updatedAt: number
}
export interface Sample { at: number; tokens: number; durationMs: number; speed: number }
export type BodyKind = 'progress' | 'final'
export type DelayKind = 'estimate' | 'upperBound' | 'actual'
export const version = '1.5.1'
export const defaults = {
  pets: petDefaults,
  autoOpen: true, timers: true, collapse: false, animation: true,
  metric: 'average' as 'average'|'latest'|'request', window: 5 as 3|5|10,
  filter: true, turnOnly: false, tokens: true, interval: 1 as 1|2|3, theme: 'auto' as 'auto'|'light'|'dark',
  compact: false, days: 30 as 7|14|30, daily: false,
}
export type Settings = typeof defaults
export interface Usage {
  input_tokens?: number; cached_input_tokens?: number; output_tokens?: number
  reasoning_output_tokens?: number; total_tokens?: number
}
export interface Release { at: number; tag?: string; error?: string; assets?: string[] }
export interface Health {
  version: string; manifest?: string; skill: boolean; database: boolean
  hookAt?: number; syncAt?: number; rejected?: 'short'|'burst'; platform: string
}
export interface Body extends Sample { turn: string; kind: BodyKind; screened?: true; model?: string; tier?: string }
export interface Readings {
  bodies?: Body[]
  rejectReason?: 'short'|'burst'
  filter?: boolean
  group?: string
  groupAt?: number
  answer?: Body
  rejectedAt?: number
  delay?: { turn: string; at: number; ms: number; kind: DelayKind }
}
export interface Timing {
  startedAt: number
  ended: boolean
  bodyCurrent: boolean
  requestCurrent: boolean
  rejected: number
  lastHookAt?: number
  missing: boolean
}
export interface Metrics {
  pluginTokens?: number
  timing?: Timing
  requestStartedAt?: number
  model?: string
  tier?: string
  usage?: Usage
  requests?: number
  partial?: boolean
  bodies?: Sample[]
  currentBodies?: number
  requestInTurn?: boolean
  outputTokens?: number
  ttftMs?: number
  ttftKind?: DelayKind
  ttftPrevious?: boolean
  answer?: Sample
  answerKind?: BodyKind
  answerPrevious?: boolean
  history: Sample[]
  measuring: boolean
  hooksSeen: boolean
  reading: 'ready' | 'pending' | 'unavailable'
}
export interface Overhead {
  sync: number
  light: number
  open: number
  status: number
  bytes: number
  estimate?: number
}
export interface Snapshot {
  settings?: Settings
  rejected?: Health['rejected']
  release?: Release
  task?: Task
  taskCurrent?: boolean
  activity?: Operation | null
  overhead?: Overhead
  metrics: Metrics
  revision: number
}
export interface SnapshotParts {
  progress: Pick<Snapshot,'task'|'taskCurrent'|'revision'|'activity'>
  readings: Pick<Snapshot,'metrics'|'rejected'>
  settings: Settings
  statistics: Pick<Snapshot,'overhead'|'release'>
}
// Desktop may defer mounting the tool result for several minutes.
export const launchWindowMs = 10 * 60_000
export interface PanelReply {
  standby?: boolean
  unbound?: boolean
  snapshot?: Snapshot
  fingerprint?: string
  patch?: Partial<SnapshotParts>
  unchanged?: boolean
}
export function emptyMetrics(): Metrics {
  return { history: [], measuring: false, hooksSeen: false, reading: 'pending' }
}
export const statusText: Record<StepStatus, string> = {
  completed: '已完成', in_progress: '进行中', pending: '待处理',
  blocked: '受阻', failed: '失败', interrupted: '已中断',
}
