---
name: task-progress
description: 分阶段开发、排查、验证时用右侧面板跟踪任务进度及 token/s。普通问答和单步操作不展开。
---

只测速用 progress_open。多阶段用 progress_sync，短唯一英文 taskId，action=start 和 steps（稳定短 id、简短 title、status），勿传敏感信息。仅首次 shouldOpen 时打开一次，不重开、不轮询。
阶段切换、受阻、中断或结束时仅合并发 taskId、changes（id、status，受阻或失败补 reason）。改清单用 update+steps。聊天只报关键进展、阻塞和结果，面板不可用也继续，不重复列清单。
