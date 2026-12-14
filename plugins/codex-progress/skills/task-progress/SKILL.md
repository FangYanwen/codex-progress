---
name: task-progress
description: 在 Codex 的多步骤任务中使用右侧进度清单和 token/s 面板。适用于分阶段开发、排查、验证或用户要求查看进度和速度时。普通问答和单步操作不自动展开。
---

用户只想查看速度或打开面板时，直接调用 progress_open，不创建虚构任务。

多步骤任务用 progress_sync 跟踪真实进展。
- 首次发送唯一英文 taskId、action=start 和完整 steps，每步用稳定 id、简短 title 和 status。只传摘要，勿传敏感信息。
- 仅首次 shouldOpen=true 时尝试 progress_open 一次。打开后用 progress_status(waitMs=2500) 确认可见。用户关闭后不自动重开。
- 仅在关键阶段切换、受阻、中断或结束时发送 taskId 和 changes，包含变更的 id、status，受阻或失败补 reason。合并同时变化的步骤，跳过重复状态。增删、重排或改名时用 action=update 和完整 steps。
- visible=true 时在聊天简报关键进展、验证和遗留事项。未确认可见或工具不可用时在聊天显示简短清单，继续任务。不要模拟面板回执。
