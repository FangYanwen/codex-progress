import type { PetId } from './pets'

// Every scene is available to every partner. The second column only selects
// the preferred member of an automatic team at a step boundary.
export const jobs = {
  plan:     ['梳理需求', 'deepseek'],
  search:   ['查找文件', 'deepseek'],
  read:     ['翻阅资料', 'deepseek'],
  review:   ['审查代码', 'deepseek'],
  write:    ['整理文档', 'gemini'],
  code:     ['编写代码', 'gpt'],
  design:   ['调整样式', 'gemini'],
  media:    ['处理素材', 'gemini'],
  preview:  ['预览页面', 'gemini'],
  mobile:   ['设备调试', 'gemini'],
  api:      ['对接接口', 'gpt'],
  sql:      ['查询数据', 'deepseek'],
  data:     ['分析数据', 'deepseek'],
  perf:     ['分析性能', 'deepseek'],
  config:   ['配置环境', 'gpt'],
  terminal: ['执行命令', 'gpt'],
  build:    ['构建打包', 'gpt'],
  git:      ['管理版本', 'gpt'],
  test:     ['执行测试', 'gpt'],
  debug:    ['排查问题', 'gpt'],
  deploy:   ['部署服务', 'gpt'],
  publish:  ['准备交付', 'gemini'],
  clean:    ['清理文件', 'deepseek'],
  wait:     ['等待命令', 'gpt'],
  save:     ['整理文件', 'gemini'],
  mini:     ['小程序调试', 'gemini'],
  spec:     ['量取标注', 'gemini'],
  contract: ['接口文档', 'gpt'],
  network:  ['跟踪请求', 'deepseek'],
  scan:     ['真机扫码', 'gemini'],
  slice:    ['导出切图', 'gemini'],
  compare:  ['比对画面', 'gemini'],
  logs:     ['追踪日志', 'deepseek'],
  migrate:  ['迁移数据', 'deepseek'],
  ci:       ['运行流水线', 'gpt'],
  install:  ['安装升级', 'gpt'],
  privacy:  ['核查权限', 'deepseek'],
  charts:   ['生成图表', 'deepseek'],
  confirm:  ['等待确认', 'gemini'],
  web:      ['检索网页', 'deepseek'],
  toolWait: ['等待工具', 'gpt'],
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
  if (op.job === 'wait' || op.job === 'toolWait')
    return age >= waitAfterMs && age < maxWaitMs ? op.job : undefined
  if (op.saved && age >= filingAfterMs) return age < feedbackMs ? 'save' : undefined
  return age < feedbackMs ? op.job : undefined
}
