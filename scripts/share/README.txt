任务进度与速度  |  Codex Desktop 本地插件 v1.1.1

安装前

请使用自己的 Codex Desktop 和账号。需要 Node.js 22.13 或更高版本，以及支持插件命令的 Codex CLI。
在终端依次执行 node --version 和 codex plugin --help 检查。缺少依赖时请参考官方说明。
Node.js     https://nodejs.org/zh-cn/download
Codex CLI   https://learn.chatgpt.com/docs/codex/cli

安装

1. 完整解压 ZIP，保留 .agents 和 plugins 两个目录。请先确认文件来源可信并审阅脚本。
2. Windows 双击 install.cmd。Mac 双击 install.command，Apple Silicon 和 Intel 使用同一个 Mac 包。
   如果系统不允许直接启动，请按设备安全策略处理。已经审阅并信任脚本的用户也可在解压目录的终端运行 node setup.cjs menu。
3. 输入 Y 安装或升级。插件自带 task-progress Skill，不需要 AGENTS.md 或其他个人规则。
4. 安装成功后在 Codex 设置 → Hooks 中审阅 codex-progress 的四项 Hooks。
   PreModelRequest 和 PostModelRequest 用于请求计时，Stop 和 Interrupt 用于结束或中断任务。
   未信任时仍可同步任务和读取可用的本地回答记录。请求均速和对应趋势图需要收到授权后的有效请求。
5. 新建本地对话，试试“用任务进度与速度跟踪这个任务，检查项目目录、依赖和构建配置”。
   如果面板没有自动出现，从当前会话右侧打开“任务进度与速度”。旧会话还没刷新时可保存工作，重启 Codex Desktop。

本机影响

安装器只操作当前用户的 Codex 配置，使用 CODEX_HOME，默认是用户主目录下的 .codex。
市场副本位于 progress-share，插件名为 codex-progress@local-task-monitor。安装后可删除解压目录。
安装、升级、卸载均不读取或修改个人规则文件。旧版留下的自定义规则由用户自行决定是否保留。
安装器不会替你信任 Hooks。插件通过 stdio 在本机运行，不上传会话或调用额外模型 API。
任务摘要、数值和少量关联信息保存在本机 SQLite。请勿在任务标题和阻塞原因中写入秘密。
默认每秒检查本地记录。主数字默认显示最近 5 段有效正文的加权均速，可切换最新正文速度和最近请求均速。趋势图同步切换。首 token 延迟先显示估算值或上限，完成后按 Codex 记录校正。
面板显示读数时间和略过原因。首次采样前显示“采集中”，只有请求数据时标注“暂显请求均速”。
连续略过两段或执行中 30 秒无有效正文时，若本轮有最近 30 秒的后续有效请求，主数字和趋势图会暂显请求均速。新正文到达后自动恢复，不改变偏好。
“计时待检查”表示本轮已有输出但缺少有效请求计时。请检查 Codex 设置 → Hooks 的授权和运行状态。收到有效计时后提示自动消失。
Mac 安装时记录正在使用的 Node 路径。如 Node 版本管理器删除了旧版本，切换到可用版本后重新安装即可。

使用新版

概览显示步骤耗时和本轮用量。点击步骤展开详情，缺少计时的步骤显示 --。统计可查看输入、缓存、输出和推理明细。
右上角设置可切换紧凑模式、主题、采样窗口、刷新间隔及自动打开等选项。保留时间默认为 30 天，缩短会清理过期插件数据。
运行自检可检查版本和本地数据状态。进度清单仅在面板展示，面板关闭时内置 Skill 不要求在聊天里复制清单。
检查更新默认手动。可开启每天一次，只访问 GitHub 的公开版本接口，不上传会话，不自动安装。

更新与卸载

更新时解压新版，再按上面的步骤安装。若提示同名市场属于其他目录，请先确认旧安装来源。
使用内置 Skill 时按关键阶段增量同步，重复状态不重复写入。面板可见时按设置读取快照。没有新样本时保留本会话的上次有效值。
卸载时重新解压本包，在 Windows 双击 uninstall.cmd，在 Mac 双击 uninstall.command，输入 Y 确认。
也可在解压目录运行 node setup.cjs confirm-remove。
卸载只移除此插件、内置 Skill 和它管理的本地市场副本。用户自己的规则保留，安装器不主动清空历史测速数据库。
如遇故障，可在终端运行 codex plugin list --marketplace local-task-monitor --json 查看是否已启用。
