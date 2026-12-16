import type { Metrics, Settings, Snapshot } from '../shared/types'

const staleMs = 30_000

export function ageText(at: number, now: number) {
  const seconds = Math.max(0, Math.floor((now-at)/1000))
  if (seconds < 5) return '刚刚'
  if (seconds < 60) return seconds+' 秒前'
  if (seconds < 3600) return Math.floor(seconds/60)+' 分钟前'
  if (seconds < 86400) return Math.floor(seconds/3600)+' 小时前'
  return Math.floor(seconds/86400)+' 天前'
}

export function hookHint(m: Metrics) {
  if (!m.timing?.missing) return ''
  const reason = m.timing.requestCurrent ? '近期请求缺少完整计时' : '本轮已有输出，尚无有效请求计时'
  return reason+'。请在 Codex 设置 → Hooks 检查授权和运行状态。'
}

// Only change the presentation. Never write request speeds into body history or preferences.
export function speedView(m: Metrics, selected: Settings['metric'], now: number,
  rejected: Snapshot['rejected'], online: boolean) {
  const t = m.timing, request = m.history.at(-1), body = m.answer
  const age = now - (t?.bodyCurrent && body ? body.at : t?.startedAt ?? now)
  const stale = !!t && !t.ended && age >= staleMs
  const waiting = (t?.rejected ?? 0) >= 2 || stale
  const currentRequest = (t?.requestCurrent ?? m.requestInTurn) && !t?.missing
  const fresh = !!request && currentRequest &&
    request.at <= now+1000 && now-request.at < staleMs && request.at > (body?.at ?? 0)
  // A request containing the last valid body can finish slightly after that body.
  // Do not switch to that same request just because the user is waiting on a tool.
  const later = !t?.bodyCurrent || !body || (!!request && request.at-request.durationMs >= body.at)
  const fallback = selected !== 'request' && !!request &&
    !!fresh && (!body || (online && later && waiting))
  const mode = fallback ? 'request' : selected
  const requestOld = !!request && (!currentRequest || now-request.at >= staleMs)
  const bodyOld = !!body && (m.answerPrevious || stale || !online)
  let reason = ''
  if (online && selected !== 'request') {
    if (rejected === 'short') reason = '已略过不足 750 毫秒的正文片段'
    else if (rejected === 'burst') reason = '已略过短时异常速度'
    else if (stale) reason = '超过 30 秒未收到有效正文'
    else if (body && t && !t.bodyCurrent) reason = '本轮尚无有效正文'
    else if (fallback) reason = '等待有效正文'
    if (reason && fallback) reason += '，暂显含等待的请求均速，正文有效后自动切回'
  }
  return { fallback, mode, requestOld, bodyOld, reason }
}
