import type { PetId } from './pets'

// Every scene is available to every partner. The second column only selects
// the preferred member of an automatic team at a step boundary.
export const jobs = {
  plan:     ['梳理需求', 'qwen'],
  search:   ['查找文件', 'claude'],
  read:     ['翻阅资料', 'claude'],
  review:   ['审查代码', 'claude'],
  write:    ['整理文档', 'claude'],
  code:     ['编写代码', 'gpt'],
  design:   ['调整样式', 'gemini'],
  media:    ['处理素材', 'gemini'],
  preview:  ['预览页面', 'gemini'],
  mobile:   ['设备调试', 'grok'],
  api:      ['对接接口', 'gpt'],
  sql:      ['查询数据', 'deepseek'],
  data:     ['分析数据', 'deepseek'],
  perf:     ['分析性能', 'deepseek'],
  config:   ['配置环境', 'gpt'],
  terminal: ['执行命令', 'gpt'],
  build:    ['构建打包', 'gpt'],
  git:      ['管理版本', 'qwen'],
  test:     ['执行测试', 'grok'],
  debug:    ['排查问题', 'grok'],
  deploy:   ['部署服务', 'qwen'],
  publish:  ['准备交付', 'qwen'],
  clean:    ['清理文件', 'qwen'],
  wait:     ['等待命令', 'gpt'],
  save:     ['整理文件', 'claude'],
  work:     ['工作中', 'gpt'],
} as const satisfies Record<string, readonly [string, PetId]>
export type Job = keyof typeof jobs
export type Operation = { job: Job; at: number; saved?: boolean }

export const waitAfterMs = 1500
export const maxWaitMs = 90000
const feedbackMs = 8500
const filingAfterMs = 4500

// Absolute times allow the panel to expire feedback after a hidden tab or
// reconnect, without starting a timer for each operation.
export function activeJob(op: Operation | null | undefined, now: number) {
  if (!op || !Number.isFinite(op.at) || now < op.at) return
  const age = now - op.at
  if (op.job === 'wait') return age >= waitAfterMs && age < maxWaitMs ? 'wait' : undefined
  if (op.saved && age >= filingAfterMs) return age < feedbackMs ? 'save' : undefined
  return age < feedbackMs ? op.job : undefined
}
