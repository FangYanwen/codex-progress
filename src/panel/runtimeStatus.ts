import type { Metrics, Task } from '../shared/types'
import type { Link } from './bridge'

export const runtimeLabels = {
  requesting: '请求中',
  received: '请求已完成',
  waiting: '等待有效正文',
  idle: '暂无模型请求',
  warning: '计时待检查',
  complete: '任务已完成',
  interrupted: '任务已中断',
  reconnect: '重新连接中',
  disconnected: '连接已断开',
} as const
export type RuntimeState = keyof typeof runtimeLabels

export function runtimeState(link: Link, metrics: Metrics, task: Task | undefined,
  now: number, waiting: boolean): RuntimeState {
  if (link === 'offline' || link === 'unbound') return 'disconnected'
  if (link !== 'online') return 'reconnect'
  if (metrics.timing?.missing) return 'warning'
  if (metrics.measuring && !metrics.timing?.ended) return 'requesting'
  if (task?.endedAt) {
    if (task.steps.length && task.steps.every(s => s.status === 'completed')) return 'complete'
    if (task.steps.some(s => s.status === 'interrupted')) return 'interrupted'
  }
  const last = metrics.history.at(-1)
  if (last && metrics.timing?.requestCurrent !== false && now >= last.at && now-last.at < 3000)
    return 'received'
  if (waiting && !metrics.timing?.ended && metrics.reading === 'ready') return 'waiting'
  return 'idle'
}

export function requestTime(start: number | undefined, now: number) {
  if (!start || start > now || !Number.isFinite(start)) return ''
  const seconds = (now - start) / 1000
  if (seconds < 60) return seconds.toFixed(1) + ' 秒'
  const double = (n: number) => String(Math.floor(n)).padStart(2,'0')
  const hours = seconds >= 3600 ? double(seconds / 3600) + ':' : ''
  return hours + double(seconds / 60 % 60) + ':' + double(seconds % 60)
}
