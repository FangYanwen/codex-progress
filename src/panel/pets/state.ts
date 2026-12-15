import type { Task } from '../../shared/types'
import type { RuntimeState } from '../runtimeStatus'
import { classify } from './classifier'
import { jobs, type Job } from '../../shared/activity'

// A successful *request* can still leave many steps unfinished. Only the plan owns completion.
export function workshopState(task: Task | undefined, runtime: RuntimeState, operation?: Job) {
  const steps = task?.steps ?? []
  const active = steps.filter((s) => s.status === 'in_progress')
  const issues = steps.filter((s) => s.status === 'failed' || s.status === 'blocked')
  const paused = steps.filter((s) => s.status === 'interrupted')
  const done = steps.filter((s) => s.status === 'completed').length
  const percent = steps.length ? Math.floor((done * 100) / steps.length) : 0
  const base = { done, percent, steps, active }
  if (runtime === 'disconnected' || runtime === 'reconnect')
    return {
      ...base,
      pose: 'offline',
      label: runtime === 'reconnect' ? '重新连接中' : '连接已断开',
      targets: [],
      alert: true,
    }
  if (issues.length) {
    const failed = issues.some((s) => s.status === 'failed')
    return {
      ...base,
      pose: failed ? 'failed' : 'blocked',
      label: issues.length > 1 ? issues.length + ' 处异常' : failed ? '执行失败' : '任务受阻',
      targets: issues,
      alert: true,
    }
  }
  if (paused.length)
    return { ...base, pose: 'interrupted', label: '任务已中断', targets: paused, alert: true }
  if (steps.length && done === steps.length)
    return { ...base, pose: 'complete', label: '验收成果', targets: [], alert: false }
  if (active.length) {
    const job = (active.length === 1 && operation) || classify(active[0].title)
    const label = jobs[job][0] + (active.length > 1 ? ' · ' + active.length + ' 项' : '')
    return { ...base, pose: job, label, targets: active, alert: false }
  }
  if (runtime === 'requesting' || runtime === 'waiting')
    return {
      ...base,
      pose: 'wait',
      label: runtime === 'requesting' ? '模型请求中' : '等待正文',
      targets: [],
      alert: false,
    }
  return { ...base, pose: 'idle', label: steps.length ? '等下一步' : '等待任务', targets: [], alert: false }
}
