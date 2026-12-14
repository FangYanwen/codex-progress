<p align="center"><img width="80" height="80" alt="Codex Progress" src="plugins/codex-progress/assets/logo.png"></p>

# Codex Progress · 任务进度与速度

在 Codex Desktop 的会话右侧看任务进度、卡在哪一步，以及回答输出有多快。支持 Windows 和 macOS，使用本地 MCP Server 和 SQLite，不需要单独的 API Key。

## 让 AI 帮你安装

把下面这段话复制给能操作你电脑的 Codex。

> 请打开 https://github.com/FangYanwen/codex-progress ，按仓库根目录的 AI_INSTALL.md 在我的电脑上安装 Codex Progress，启用多步骤任务自动展示进度。先核对来源、系统、Node.js 和 Codex CLI，再检查安装器及 Hooks。保留我现有的全局规则，不要替我信任 Hooks。安装后验证插件是否已启用，并告诉我还需完成哪些操作。

[AI 安装说明](AI_INSTALL.md) 包括环境检查、安装、验证、更新和卸载。只想手动打开面板，可以在请求中补充“只安装插件，不改全局规则”。

## 自己安装

需要 Codex Desktop、支持 `codex plugin` 的 [Codex CLI](https://learn.chatgpt.com/docs/codex/cli) 和 [Node.js](https://nodejs.org/zh-cn/download) 22.13 或更新版本。建议使用当前 LTS。使用已打包的文件无需运行 npm install。

| 系统 | 下载安装包后完整解压 | 卸载 |
| --- | --- | --- |
| [Windows 下载](https://github.com/FangYanwen/codex-progress/releases/download/v1.0.1/codex-progress-1.0.1-windows.zip) | 双击 `install.cmd` | 双击 `uninstall.cmd` |
| [macOS 下载 · Apple Silicon / Intel](https://github.com/FangYanwen/codex-progress/releases/download/v1.0.1/codex-progress-1.0.1-macos.zip) | 双击 `install.command` | 双击 `uninstall.command` |

可在 [Releases](https://github.com/FangYanwen/codex-progress/releases/latest) 获取对应 ZIP 和 SHA-256 校验文件。双击启动请使用上表的系统专用安装包。通过 **Code → Download ZIP** 或 Git 获取源码时，Mac 启动脚本可能没有执行权限，请在仓库根目录运行以下命令。

```sh
node scripts/share/setup.cjs menu
```

选择 `1` 可安装并添加全局进度规则。选择 `2` 只安装插件，保持现有规则不变。安装器会将运行文件复制到本机 Codex 目录，安装成功后可移走下载的文件。

### 完成授权

在 **Codex 设置 → Hooks** 中查看 `codex-progress@local-task-monitor`，自行审阅并决定是否信任四项 Hooks。命令定义见 [hooks.json](plugins/codex-progress/hooks/hooks.json)，对应源码见 [src/hooks/index.ts](src/hooks/index.ts)。更新后客户端可能提示重新审核。详见 [Codex Hooks 文档](https://learn.chatgpt.com/docs/hooks#review-and-trust-hooks)。

新建本地对话，试着让 Codex “检查项目的目录、依赖和构建配置，给我一份总结”。模型会根据全局规则尝试打开面板。没有自动展开时，从会话右侧的插件入口选择 **任务进度与速度**。如果旧会话仍未加载插件，保存工作后重新启动桌面端。

## 面板里有什么

- **进度清单** · 完成数、百分比、当前步骤和受阻原因。六种自定义 SVG 状态图标支持深浅色和减少动画。长清单自动定位当前步骤。
- **可见性检测** · 已显示时复用面板。关闭或连接中断后，自动规则让后续进展回到聊天清单。简单问答无需打开。
- **速度趋势** · 最近 20 次有效请求。鼠标悬停或键盘左右键可查看单次请求的输出量与耗时。
- **会话隔离** · 每个线程保存自己的任务摘要和数值。无法确认线程时停止绑定。

| 指标 | 计算方式 |
| --- | --- |
| 正文均速 | 执行时显示最新一段进度消息的均速，最终回答到达后显示回答正文均速。优先用该段的 `content_token_count` 除以该段输出秒数。旧记录缺少此字段时，仅对单段且无工具混入的请求使用输出量减推理量估算 |
| 最近请求均速 | 单次成功模型请求的全部输出 token 除以从 Pre 到 Post 的秒数，含等待时间 |
| 首 token 延迟 | 执行中用本轮开始到首段文字开始输出的间隔估算。先生成工具调用时标出上限（≤）。收到 Codex 的 `time_to_first_token_ms` 后以该值为准 |
| 本轮输出 | 该轮累计输出，包含推理和工具调用 |
| 任务耗时 | 首次同步到结束或中断的时间，包含执行工具和等待的时间 |

面板可见时每秒读取一次本地快照，随消息和请求记录分段刷新。生成长段文字时，速度会在该段记录写入后更新。新一轮开始或会话记录暂不可读时，这两项各自保留当前会话最近 30 天内的有效值，并标注「上次」。不会借用其他对话的记录。

新会话首次采样前显示「采集中」。只有请求数据时，主数字标明「暂显请求均速」，收到正文样本后自动切换。未信任请求 Hooks 时，仍可从匹配的会话记录读取正文均速与首 token 延迟。

## 本地数据和兼容性

安装器通过 Codex CLI 注册 `local-task-monitor` 市场并启用插件。市场副本位于 `CODEX_HOME/progress-share`，默认在用户主目录的 `.codex` 下。自动模式只管理有效全局规则文件中的独立标记片段。已存在的其他同名市场会触发保护。

插件通过 stdio 工作。运行时不监听 HTTP 端口，不把会话发送给外部服务，不额外调用模型进行测速。插件读取当前线程对应的本地记录，只将任务摘要、数值及必要的关联信息保存到 `PLUGIN_DATA/progress.sqlite`。保留期为 30 天，运行期间清理过期数据。请不要将密码或密钥放进步骤标题和原因。

使用 [MCP Thread Entrypoint](https://github.com/openai/mcp-extensions/blob/main/docs/spec.md#thread-entrypoint) 和 [Codex 本地插件市场](https://developers.openai.com/plugins/build/plugins)。面板位置、可用工具和 Hooks 受宿主版本、权限及组织策略影响。Windows 已验证本地安装、更新、卸载和 MCP 通信。macOS 已检查脚本语法、执行权限和两种芯片的路径处理，尚未完成 Mac 真机验收。

## 开发与打包

前端使用 Vue 3、TypeScript 和 Vite。服务端使用 Node.js、MCP SDK 和内置 SQLite。仓库内包含可直接安装的构建产物。

```sh
npm ci --ignore-scripts
npm run build
npm run package:share
```

`npm run build` 会做类型检查并生成面板、服务端和 Hooks。打包命令在 `releases/` 生成适用于两个系统的 ZIP。安装器入口为 [setup.cjs](scripts/share/setup.cjs)，系统适配和文件清单位于 [runtime.cjs](scripts/share/runtime.cjs)。

从源码卸载时，在仓库根目录运行 `node scripts/share/setup.cjs confirm-remove`。卸载仅针对本插件、它管理的本地市场和规则片段。安装器不主动清空用户的历史数据库。
