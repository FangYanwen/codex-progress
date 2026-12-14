---
name: task-progress
description: 分阶段开发、排查、验证时用右侧面板跟踪任务进度及 token/s。普通问答和单步操作不展开。
---

只看速度时调用 progress_open。多步骤任务用 progress_sync，首次传唯一英文 taskId、action=start 和完整 steps（稳定 id、简短 title、status），不传敏感信息。仅首次 shouldOpen=true 时尝试 progress_open 一次，不自动重开或查询状态。
关键阶段切换、受阻、中断、结束时合并发送 taskId 和 changes（id、status，受阻或失败补 reason）。仅改清单时传 action=update 和完整 steps。跳过重复状态。
进度清单只在面板展示。面板关闭或工具不可用也直接继续任务，聊天只简报关键进展、实际阻塞和结果。
