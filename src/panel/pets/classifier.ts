const matches = [
  ['test', /测试|验证|验收|回归|模拟器|浏览器|test|verify|playwright|qa\b/i],
  ['debug', /修复|修正|故障|异常|排查|调试|报错|错误|bug|debug|fix/i],
  ['publish', /发布|上传|推送|部署|交付|github|push|deploy|publish|release/i],
  ['build', /构建|打包|编译|安装包|build|compile|package/i],
  ['design', /界面|页面|样式|动画|布局|视觉|设计|图标|插画|css|\bui\b|layout|design/i],
  ['data', /数据库|数据表|查询|字段|sql|database/i],
  ['api', /接口|请求|联调|网络|连接|对接|api|http|mcp/i],
  ['write', /文档|说明|整理|总结|报告|readme|docs?/i],
  ['inspect', /分析|检查|定位|阅读|读取|查看|核对|理解|调研|review|inspect|read/i],
  ['code', /代码|逻辑|实现|开发|编写|修改|调整|优化|新增|code|implement/i],
] as const
export type Job = (typeof matches)[number][0] | 'work'
export function classify(title: string): Job {
  return matches.find(([, pattern]) => pattern.test(title))?.[0] ?? 'work'
}
export const jobNames: Record<Job, string> = {
  inspect: '检查线索',
  code: '编写代码',
  design: '绘制界面',
  api: '连接接口',
  data: '整理数据',
  debug: '调试修复',
  test: '执行验证',
  build: '组装打包',
  publish: '准备交付',
  write: '整理文档',
  work: '工作中',
}
