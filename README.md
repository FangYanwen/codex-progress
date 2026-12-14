<p align="center"><img width="80" height="80" alt="Codex Progress" src="plugins/codex-progress/assets/logo.png"></p>

# Codex Progress · 任务进度与速度

在 Codex Desktop 的会话右侧看任务进度、卡在哪一步，以及回答输出有多快。支持 Windows 和 macOS，使用本地 MCP Server 和 SQLite，不需要单独的 API Key。

**v1.1.0** 支持正文加权测速、三种同口径趋势图、独立步骤计时、本轮 Token 明细、状态自检、本地设置、GitHub 更新检测和紧凑布局。

## 让 AI 帮你安装

把下面这段话复制给能操作你电脑的 Codex。

> 请打开 https://github.com/FangYanwen/codex-progress ，按 AI_INSTALL.md 在我的 Windows 或 Mac 上安装或更新到最新正式版，使用插件自带的 task-progress Skill。先核对来源、环境、安装器与 Hooks。不要修改个人规则或代替我信任 Hooks。完成后核实版本、启用状态和内置 Skill，说明还需我做什么。

[AI 安装说明](AI_INSTALL.md) 包括环境检查、安装、验证、更新和卸载。插件不需要额外的全局指令。

## 自己安装

需要 Codex Desktop、支持 `codex plugin` 的 [Codex CLI](https://learn.chatgpt.com/docs/codex/cli) 和 [Node.js](https://nodejs.org/zh-cn/download) 22.13 或更新版本。建议使用当前 LTS。使用已打包的文件无需运行 npm install。

| 系统 | 下载安装包后完整解压 | 卸载 |
| --- | --- | --- |
| [Windows 下载](https://github.com/FangYanwen/codex-progress/releases/download/v1.1.0/codex-progress-1.1.0-windows.zip) | 双击 `install.cmd` | 双击 `uninstall.cmd` |
| [macOS 下载 · Apple Silicon / Intel](https://github.com/FangYanwen/codex-progress/releases/download/v1.1.0/codex-progress-1.1.0-macos.zip) | 双击 `install.command` | 双击 `uninstall.command` |

可在 [Releases](https://github.com/FangYanwen/codex-progress/releases/latest) 获取对应 ZIP 和 SHA-256 校验文件。双击启动请使用上表的系统专用安装包。通过 **Code → Download ZIP** 或 Git 获取源码时，Mac 启动脚本可能没有执行权限，请在仓库根目录运行以下命令。

```sh
node scripts/share/setup.cjs menu
```

输入 `Y` 确认安装或更新。安装器会将运行文件复制到本机 Codex 目录，安装成功后可移走下载的文件。插件自带 [task-progress Skill](plugins/codex-progress/skills/task-progress/SKILL.md)，不需要配置全局规则。

### 完成授权

在 **Codex 设置 → Hooks** 中查看 `codex-progress@local-task-monitor`，自行审阅并决定是否信任四项 Hooks。命令定义见 [hooks.json](plugins/codex-progress/hooks/hooks.json)，对应源码见 [src/hooks/index.ts](src/hooks/index.ts)。更新后客户端可能提示重新审核。详见 [Codex Hooks 文档](https://learn.chatgpt.com/docs/hooks#review-and-trust-hooks)。

新建本地对话，直接说“用任务进度与速度跟踪这个任务，检查项目的目录、依赖和构建配置”。也可以只说“打开任务进度和速度面板”。Codex 可以根据任务描述选择内置 Skill，选择后会尝试打开面板。自动匹配取决于客户端和模型。没有自动展开时，从会话右侧的插件入口选择 **任务进度与速度**。如果旧会话仍未加载插件，保存工作后重新启动桌面端。

## 面板里有什么

- **进度清单** · 完成数、百分比、当前步骤和受阻原因。六种自定义 SVG 状态图标支持深浅色和减少动画。长清单自动定位当前步骤。
- **可见性检测** · 已显示时复用面板。进度清单仅在面板显示。面板不可见、关闭或连接中断时继续任务，内置 Skill 不再要求聊天列备用清单。简单问答无需打开。
- **速度趋势** · 在主数字右侧切换近期正文均速、最新正文速度和最近请求均速。图表显示所选口径最近 20 个有效点，悬停或按左右键可查看对应输出量与耗时。
- **会话隔离** · 每个线程保存自己的任务摘要和数值。无法确认线程时停止绑定。

| 指标 | 计算方式 |
| --- | --- |
| 近期正文均速 | 默认汇总最近 5 个有效文字片段，以 Token 总量除以总输出秒数。可选 3、5、10 段。样本不足时使用已有片段，切换模型或服务档位时重新采样 |
| 最新正文速度 | 显示最新一段进度消息或最终回答的速度。优先用该段的 `content_token_count` 除以该段输出秒数。旧记录缺少此字段时，仅对单段且无工具混入的请求使用输出量减推理量估算 |
| 最近请求均速 | 单次成功模型请求的全部输出 token 除以从 Pre 到 Post 的秒数，含等待时间 |
| 首 token 延迟 | 执行中用本轮开始到首段文字开始输出的间隔估算。先生成工具调用时标出上限（≤）。收到 Codex 的 `time_to_first_token_ms` 后以该值为准 |
| 本轮输出 | 该轮累计输出，包含推理和工具调用 |
| 任务耗时 | 首次同步到结束或中断的时间，包含执行工具和等待的时间 |

步骤右侧显示累计执行时间，受阻和中断期间暂停，继续执行后累加。缺少独立计时的合并步骤显示 `--`。绿点标记耗时最长的已完成步骤，点击标题展开详情。任务总耗时包含等待时间。

在 **统计** 查看本轮 Token 总量、输入、缓存命中率、输出、推理输出及请求数。优先采用会话记录的 `turn_token_usage` 累计值，缺少时按可识别的请求去重汇总，标记可能不完整。缓存输入和推理输出属于分项，不重复相加。用量无法换算为订阅额度或账单。

在右上角 **设置** 控制自动打开、计时、折叠、动画、异常过滤、测速指标、统计窗口、刷新间隔、Token 明细、主题、紧凑模式和历史保留时间。修改跨本机项目生效。服务档位为中文显示，如 Priority 显示为「优先模式」。运行自检可查看组件版本、MCP、数据库、会话记录、内置 Skill 文件及请求回调。没有回调时请检查 Hooks，尚无数据不代表未授权。

面板可见时默认每秒读取一次本地快照（可选 2 或 3 秒），随消息和请求记录分段刷新。生成长段文字时，速度会在该段记录写入后更新。新一轮开始或会话记录暂不可读时，这两项各自保留当前会话保留期内的有效值，并标注「上次」。不会借用其他对话的记录。

新会话首次采样前显示「采集中」。只有请求数据时，主数字标明「暂显请求均速」，收到正文样本后自动切换。未信任请求 Hooks 时，仍可从匹配的会话记录读取正文均速与首 token 延迟。

从 v1.0.2 起，短于 750 ms 的正文片段不单独测速。当本轮已有至少 3 个有效样本时，若新片段不足 2 秒且速度超过最近最多 5 个有效样本中位数的 2.5 倍，也沿用上次有效值。这样可以减少消息集中到达时的虚高读数。阈值是估算策略，可能略过真正很快的短句。请求均速、趋势图和首 token 延迟独立计算。

## 按阶段同步进度

简单问答和单步任务无需同步。多步骤任务只在启动、关键阶段切换、范围变化、阻塞、中断和结束时同步。同一阶段的读文件、执行命令等操作不单独触发汇报。正常情况下只发一次打开请求，不另行查询状态。聊天只需简报关键进展、阻塞和结果。

首次调用 `progress_sync` 发送完整清单，之后仅传变化的步骤。下面两行分别是一次初始化和一次阶段切换。

```jsonl
{"taskId":"check","action":"start","steps":[{"id":"1","title":"检查清单","status":"in_progress"},{"id":"2","title":"验证面板","status":"pending"}]}
{"taskId":"check","changes":[{"id":"1","status":"completed"},{"id":"2","status":"in_progress"}]}
```

受阻、失败时附上 `reason`。同一批内出现重复或未知步骤 ID，整批不写入。重复同步相同状态不递增版本号。增删、重排、改名仍用 `action=update` 和完整 `steps`，兼容旧调用。初始化回执含 `visible` 和 `shouldOpen`，更新只返回 `visible`，需要完成数和版本号时用 `progress_status`。

### 同一任务的实测开销

在隔离目录分别启动两版打包的 MCP 服务，检查插件版本、五个工具、右侧面板资源和运行文件、内置 Skill 与 Hooks。所有组使用相同的四步清单和任务 ID。逐步组在开始及每步结束后同步，合并组在开始、第 2 步和第 4 步后同步。

| 版本与同步方式 | 调用次数 | 参数 Tokens | 回执 Tokens | 合计 | 较基线节省 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 1.0.1 逐步全量 | 5 | 444 | 135 | 579 | — |
| 1.0.1 合并全量 | 3 | 266 | 81 | 347 | 40.1% |
| 1.0.2 逐步全量 | 5 | 444 | 30 | 474 | 18.1% |
| 1.0.2 逐步增量 | 5 | 188 | 30 | 218 | 62.3% |
| 1.0.2 合并增量 | 3 | 150 | 20 | 170 | 70.6% |

用 `js-tiktoken 1.0.21` 的 `o200k_base` 对每次 `progress_sync` 的紧凑 JSON 参数和实际文本回执分别计数。加上各一次打开和状态确认，两端分别为 634 和 215 Tokens。以上不含系统指令、工具定义、MCP 封装、其他模型输出或缓存计费，仅反映此任务的进度交互文本开销。

### v1.1.0 同任务复测

两版打包的 MCP 服务都完成了相同的四项检查，涵盖版本、工具、面板资源和运行文件、Skill 与 Hooks。每版合并同步 3 次。新一轮测试的标题与上表不同，请只在下面两行之间比较。

| 版本 | 同步参数 | 同步回执 | 打开和确认 | 交互文本合计 | Skill 文件 | 模型可见工具定义 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 1.0.2 | 142 | 20 | 45 | 207 | 282 | 439 |
| 1.1.0 | 142 | 20 | 5 | 167 | 190 | 439 |

按相同编码计算，交互文本减少 19.3%，主要来自取消例行状态查询和缩短打开回执。Skill 文件和工具定义单列，不计入交互合计。工具定义只统计三个模型可见工具的名称、说明和输入结构。没有假定每次都会加载 Skill，也没有把省去的聊天清单计入节省量。

## 本地数据和兼容性

安装器通过 Codex CLI 注册 `local-task-monitor` 市场并启用插件。市场副本位于 `CODEX_HOME/progress-share`，默认在用户主目录的 `.codex` 下。安装、更新和卸载均不读写 `AGENTS.md` 或 `AGENTS.override.md`。旧版的个人规则不会被自动清理。已存在的其他同名市场会触发保护。

插件通过 stdio 工作。运行时不监听 HTTP 端口，不把会话发送给外部服务，不额外调用模型进行测速。插件读取当前线程对应的本地记录，只将任务摘要、数值及必要的关联信息保存到 `PLUGIN_DATA/progress.sqlite`。默认保留 30 天，可改为 7 或 14 天。缩短保留时间会清理过期插件记录，不删除 Codex 会话文件。请不要将密码或密钥放进步骤标题和原因。

**检查更新** 默认只在点击时访问 GitHub 公开仓库的最新正式版接口。可选择面板可见时每天自动检查一次，跨会话共享结果。请求不携带任务、会话内容或账号凭证。GitHub 会接收到网络连接所需的信息。发现新版可打开发布说明或下载对应压缩包，插件不会自动安装。离线时其余功能仍可用。

使用 [MCP Thread Entrypoint](https://github.com/openai/mcp-extensions/blob/main/docs/spec.md#thread-entrypoint) 和 [Codex 本地插件市场](https://developers.openai.com/plugins/build/plugins)。面板位置、可用工具和 Hooks 受宿主版本、权限及组织策略影响。Windows 已验证本地安装、更新、卸载和 MCP 通信。macOS 已检查脚本语法、执行权限和两种芯片的路径处理，尚未完成 Mac 真机验收。

## 开发与打包

前端使用 Vue 3、TypeScript 和 Vite。服务端使用 Node.js、MCP SDK 和内置 SQLite。仓库内包含可直接安装的构建产物。

```sh
npm ci --ignore-scripts
npm run build
npm run package:share
```

`npm run build` 会做类型检查并生成面板、服务端和 Hooks。打包命令在 `releases/` 生成适用于两个系统的 ZIP。安装器入口为 [setup.cjs](scripts/share/setup.cjs)，系统适配和文件清单位于 [runtime.cjs](scripts/share/runtime.cjs)。

从源码卸载时，在仓库根目录运行 `node scripts/share/setup.cjs confirm-remove`。卸载仅针对本插件、内置 Skill 和它管理的本地市场。安装器不主动清空用户的历史数据库。
