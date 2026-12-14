import type { Store } from './storage'
import type { Release } from '../shared/types'

const endpoint = 'https://api.github.com/repos/FangYanwen/codex-progress/releases/latest'
let pending: Promise<Release> | undefined

async function query(): Promise<Release> {
  const at = Date.now()
  try {
    const res = await fetch(endpoint, {
      headers: { Accept:'application/vnd.github+json', 'User-Agent':'codex-progress' },
      redirect: 'error', signal: AbortSignal.timeout(5000), credentials: 'omit',
    })
    if (!res.ok) return { at, error: [403,429].includes(res.status) ? '访问受限，请稍后重试' : '检查失败，请稍后重试' }
    const data = await res.json() as { tag_name?: string; draft?: boolean; prerelease?: boolean; assets?: {name: string}[] }
    const tag = data.tag_name
    if (data.draft !== false || data.prerelease !== false || !tag || !/^v\d{1,8}\.\d{1,8}\.\d{1,8}$/.test(tag))
      return { at, error: '未找到可识别的正式版' }
    const assets = ['windows','macos'].filter(os =>
      data.assets?.some(a => a.name === 'codex-progress-' + tag.slice(1) + '-' + os + '.zip'))
    return { at, tag, assets }
  } catch { return { at, error: '暂时无法连接 GitHub，请检查网络后重试' } }
}

// The panel can request a check, never supply a URL, headers or a download command.
export function checkRelease(s: Store, automatic: boolean): Promise<Release | undefined> {
  if (pending) return pending
  if (automatic && !s.reserveDaily()) return Promise.resolve(s.release())
  pending = query().then(result => {
    const saved = result.error ? { ...s.release(), ...result } : result
    s.saveRelease(saved)
    return saved
  }).finally(() => { pending = undefined })
  return pending
}
