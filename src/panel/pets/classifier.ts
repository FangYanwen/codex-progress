import type { Job } from '../../shared/activity'

type Rule = readonly [Job, RegExp]
// Specific verbs and phrases outrank nouns. For example, a reference to CSS,
// a database or a test suite does not by itself mean it is being modified.
const intent: Rule[] = [
  ['wait', /等待(?:后台)?(?:命令|进程|脚本|构建|编译|测试|部署|任务|服务启动|打包|重启|环境就绪|执行结果)|\bwait(?:ing)? for (?:command|process|build|tests?)\b/],
  ['save', /文件已保存|文件修改完成|(?:写入|存盘)完成|完成文件修改|整理(?:已)?修改文件|保存.{0,6}(?:文件|修改|变更|结果)|(?:写入|修改|更新)文件完成|整理文件|归档|\bsave (?:changes|files?)\b/],
  ['deploy', /(?:部署|上线)(?:到)?(?:测试|预览|生产|开发|预发|演示)(?:环境|服务器|集群|服务)/],
  ['perf', /性能瓶颈|性能分析|帧率测试|内存占用|性能优化|性能问题|压力测试|渲染开销|采样内存|测帧率/],
  ['clean', /(?:清理|删除|清除|移除|关闭).{0,7}(?:临时|测试(?:数据|脚本|环境)|调试文件|验证脚本|缓存|残留)|清理(?:测试|文件|工作|构建|环境)|\bclean(?:up| up)? (?:temp|cache|artifacts)/],
  ['publish', /验收(?:并)?(?:打包)?交付|打正式版|交付(?:成果|报告|结果)|发布(?:正式|版本|新版|测试版|预览版)|提交审核|发版|上线交付|\brelease (?:build|version|v\d)/],
  ['mobile', /(?:android|ios|iphone|ipad|安卓|移动端)\s*(?:设备)?(?:调试|真机|扫码)|连接(?:安卓|苹果|移动)设备|真机(?:调试|测试|联调|验证|预览|扫码)|开发者工具模拟器|小程序预览|手机(?:扫码|调试|验证)|扫码预览|微信开发者工具|(?:小程序|微信)模拟器|模拟器(?:调试|预览|验证)|\b(?:adb|simctl|devtools simulator)\b/],
  ['review', /(?:代码|变更|差异|提交|合并请求|pr)\s*(?:审查|审阅|评审|复核|走查)|\bcheck (?:the )?diff\b|(?:审查|审阅|评审|复核|校对).{0,12}(?:代码|逻辑|变更|差异|提交|改动|pr\b|pull request)|检查(?:本次|当前|所有|代码)?(?:改动|变更)|(?:检查|审查|复核)\s*(?:本次)?\s*git diff|\b(?:review|code review|pull request review)\b/],
  ['read', /(?:^|先)读(?:一[遍下])?.{0,8}(?:代码|文件|配置|文档|源码|css|js|ts|vue)|(?:阅读|翻阅|读取|通读|查看|查阅|研读|理解|熟悉|梳理|核对|比对).{0,16}(?:页面结构|文档|说明|源码|代码|实现|资料|配置|文件|规则|设计稿|协议|readme|\.md\b)|\b(?:read|inspect|open)\s+(?:the\s+)?(?:code|source|files?|docs?|readme|spec)/],
  ['debug', /排查|排障|调试|复现|修复|找出.{0,10}原因|(?:为什么|为何|无法|排除).{0,8}(?:不显示|加载|打开|启动|报错)|修正|修补|诊断|追查|追踪.{0,10}(?:问题|异常)|(?:查看|分析|检查|定位).{0,16}(?:报错|异常|失败|缺陷|日志|闪退|崩溃|超时|错误|原因|问题|bug)|\b(?:debug(?:ging)?|troubleshoot|investigate|reproduce|fix(?:ing)?)\b/],
  ['perf', /性能(?:分析|测试|优化|监测|对比|调优)|(?:分析|测量|优化|监控|对比).{0,12}(?:性能|帧率|内存|耗时|速度|延迟|资源占用)|压测|基准测试|测速|\b(?:performance|benchmark|profil(?:e|ing)|fps|lighthouse)\b/],
  ['write', /(?:编写|撰写|记录|补充|补齐|编制|更新|完善|生成|整理|输出|维护|修改|同步|修订|写).{0,14}(?:测试结果|注释|结论|说明|指引|指南|报告|手册|记录|日志|文档|readme|changelog|\.md\b)|\b(?:write|update|edit|generate)\s+(?:the\s+)?(?:docs?|readme|changelog|report)/],
  ['preview', /(?:截图|截屏)(?:比对|对比|比较)|(?:对比|比对|比较)截图|浏览器.{0,4}(?:查看|打开|观察)|(?:浏览器|网页|界面|本地|样式|交互|效果|chrome|edge|safari|firefox).{0,6}(?:预览|截图)|页面预览|页面截图|(?:打开|预览|截取|检查|查看|核对|对照|比对|对比|观察).{0,12}(?:页面|界面|布局|样式|渲染|视觉|截图|显示|留白|间距|浏览器|暗色|深浅色|ui\b)|\b(?:preview|screenshot|visual check|open browser)\b/],
  // A test build or a deployment image names an artifact, not a test run.
  ['build', /(?:构建|打包|编译)(?:并)?(?:测试包|测试版|部署镜像|预览版|镜像)/],
  ['test', /回归|复测|跑测|自测|联测|(?:执行|运行|跑|启动)(?:一下)?(?:自动化|用例)|检查\s*(?:typescript|ts)\s*类型|单测|测试用例|端到端|冒烟|断言|跑通|验证|联验|校验|兼容性检查|类型检查|静态检查|语法检查|测试|\b(?:tests?|testing|verify|validation|playwright|jest|pytest|vitest|e2e|qa|lint|eslint|typecheck)\b/],
  ['search', /搜索|搜寻|搜项目|搜一下|在哪个文件|查找|检索|定位|全局搜|遍历|枚举目录|扫描目录|查明入口|查出|\b(?:find|grep|search|locate|ripgrep)\b/],
  ['plan', /评估风险|需求(?:分析|整理|拆解|确认)|(?:分析|梳理|确认|明确|编制|拆分|拆解|整理|澄清|核对|细化).{0,12}(?:需求|目标|范围|计划|任务|分工|步骤|验收标准)|实施计划|设计方案|制定|规划|拟定|规划架构|架构设计|技术选型|评估方案|\b(?:plan(?:ning)?|requirements?|roadmap|architecture)\b/],
  ['deploy', /^(?:重新|开始)?部署.{0,16}(?:服务|应用|环境|集群)/],
  ['sql', /(?:查询|查阅|统计|分析|核实|读取|导出|更新|迁移|创建).{0,12}(?:数据库|数据表|表结构|记录|sql)|查询(?!计时|耗时|指标|统计).{0,10}数据|查询语句|查库|表结构|数据迁移|迁移脚本|表记录|建表|新建索引|索引调优|\b(?:sql|sqlite|mysql|postgres(?:ql)?|prisma|redis|mongodb)\b/],
  ['data', /(?:整理|统计|分析|清洗|计算|核对|对照|对比|汇总|导出|比对|处理|核算).{0,12}(?:数据|样本|开销|计时|消耗|指标|图表|报表|表格|token|销量|订单量|统计结果|折扣价|金额|占比|总价|均值|百分比)|查询(?:计时|耗时|指标|统计)|数据分析|数据可视化|埋点|\b(?:analytics|csv|excel|xlsx|metrics)\b/],
  ['config', /(?:安装|更新)(?:本机|本地)?(?:版)?插件|搭建环境|设置代理|配置(?:环境|插件|权限|参数|依赖|项目|服务|运行|变量|编译器)|安装\s*(?:mcp\s*)?(?:依赖|环境|插件|工具|node|软件|应用|组件|runtime|sdk|服务)|更新依赖|准备环境|初始化(?:工程|依赖|项目)|环境搭建|权限设置|\b(?:install|dependencies|configure|setup)\b/],
  ['git', /\bgit(?:\s+(?:diff|status|log|commit|pull|push|merge|rebase|checkout|switch|fetch))?\b|提交代码|提交并推送|合并(?:代码|分支)|拉取代码|推送(?:代码|分支|仓库|到\s*github)|切换?分支|(?:创建|新建)分支|查看(?:本地变更|提交记录|分支历史)|版本控制|管理版本|变更对比|提交变更|(?:新建|创建)\s*pr\b|\b(?:commit|rebase|merge|pull request)\b/],
  ['deploy', /部署|上线|发到服务器|启动(?:本地)?服务|重启(?:后端|前端|本地)?服务|推送镜像|回滚|容器编排|\b(?:deploy(?:ment)?|docker|kubernetes|kubectl|rollout)\b/],
  ['build', /构建|打包|编译|安装包|生成(?:插件|项目)?产物|打安装包|打补丁包|\b(?:build|compile|bundle|packaging|webpack|gradle)\b/],
  ['api', /(?:对接|接入|调用|请求|联调|联通|连接|调通|联接).{0,14}(?:接口|服务|后端|协议|链路|请求|api|mcp)|接口联调|串联前后端|抓包检查接口|\b(?:http[s]? request|fetch|curl|graphql|websocket)\b/],
  ['media', /绘制|画图|插画|原画|贴图|切图|动图|角色动作|人物帧|图集|截图素材|素材|美术|图标|图片|视频|海报|录屏|动画|动效|\b(?:image|sprite|atlas|icon|video|artwork|svg|gif|webp)\b/],
  ['terminal', /(?:运行|执行|跑|启动)(?:\s*(?:npm|pnpm|bash|终端|迁移)\s*)?(?:命令|脚本)|命令行|终端(?:执行|操作)|\b(?:run script|shell|terminal|powershell)\b/],
  ['read', /检查|核对|核实|梳理|对照|分析现有|阅读|读懂|读取|调研|审阅|查看|查阅|走读|了解|研究|分析源码|\b(?:read|inspect|audit|explore|check)\b/],
  ['design', /样式|配色|主题|布局|间距|排版|圆角|行高|深色模式|浅色模式|色值|按钮\s*(?:尺寸|位置|hover|配色|间距)|还原设计稿|figma\s*设计|边框|字号|字体|边距|颜色|响应式|美化|样式表|动效设计|视觉|页面设计|界面设计|调整(?:页面|界面)|\b(?:css|scss|wxss|less|layout|design|tailwind)\b/],
  ['code', /交互|页面(?:事件|功能)|状态切换|参数映射|wxml\s*结构|逻辑|编码|开发|实现|重构|封装|函数|编写|代码|适配|改造|增加功能|新增功能|开发功能|接入|优化算法|\b(?:code|coding|implement|refactor|programming)\b/],
]
const subject: Rule[] = [
  ['debug', /故障|异常|错误|缺陷|报错|闪退|\bbug\b/],
  ['publish', /交付|发布|推送|上传|验收|收工|提交成果|\b(?:release|publish|delivery|github)\b/],
  ['config', /配置|依赖|环境|设置|\bconfig\b/],
  ['sql', /数据库|数据表|查询|表结构/],
  ['api', /接口|请求|联调|网络|协议|\b(?:api|http|mcp)\b/],
  ['write', /文档|说明|总结|报告|\b(?:docs?|readme|documentation)\b/],
  ['plan', /需求|方案|计划|流程图/],
  ['data', /数据|统计|分析|字段|报表/],
  ['preview', /浏览器|预览|模拟器|\bbrowser\b/],
  ['design', /页面|界面|设计|\bui\b/],
  ['code', /修改|实现|调整|优化|新增|完善|扩展|功能/],
]
export function classify(title: string): Job {
  const text = title.slice(0, 512).normalize('NFKC').toLowerCase()
  return (intent.find(([, rule]) => rule.test(text)) ?? subject.find(([, rule]) => rule.test(text)))?.[0] ?? 'work'
}
