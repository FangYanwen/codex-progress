import { version, type Sample, type Step } from '../shared/types'

export function durationOf(s: Step, now: number) {
  const start = s.runningSince ?? s.startedAt
  if (s.status === 'in_progress' && start != null) return (s.elapsedMs ?? 0) + Math.max(0, now-start)
  if (s.elapsedMs != null) return s.elapsedMs
  if (s.status === 'completed' && s.startedAt && s.endedAt && s.endedAt > s.startedAt) return s.endedAt-s.startedAt
}

export function formatTime(ms?: number) {
  if (ms == null) return '--'
  if (ms > 0 && ms < 1000) return '<1 秒'
  const t = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(t/3600), m = Math.floor(t/60)%60, s = t%60
  return (h ? [h,m,s] : [m,s]).map(n => String(n).padStart(2,'0')).join(':')
}

// Keep nine leading samples so the first visible point has a full 10-sample window.
export function weighted(samples: Sample[], size: number) {
  return samples.map(({at},i) => {
    const block = samples.slice(Math.max(0,i+1-size),i+1)
    const tokens = block.reduce((total,x) => total+x.tokens,0)
    const durationMs = block.reduce((total,x) => total+x.durationMs,0)
    return { at,tokens,durationMs,speed: Math.round(tokens*10000/durationMs)/10 }
  }).slice(-20)
}

export function hasUpdate(tag?: string) {
  if (!tag || !/^v\d{1,8}\.\d{1,8}\.\d{1,8}$/.test(tag)) return false
  const parts = tag.slice(1).split('.').map(Number)
  const current = version.split('.').map(Number)
  for (let i=0;i<3;i++) if (parts[i]!==current[i]) return parts[i]>current[i]
  return false
}
