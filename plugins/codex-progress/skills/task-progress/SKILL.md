---
name: task-progress
description: 分阶段开发、排查、验证时用右侧面板跟踪任务进度及 token/s。普通问答和单步操作不展开。
---

只测速用 progress_open。progress_sync 用唯一短英文 taskId。顺序首发 plan 标题数组，阶段切换及结束发 done 累计完成数。复杂任务用 start+steps、changes 或 update+steps。仅首次 shouldOpen 时打开一次，不轮询。聊天只报重点，面板不可用也继续，勿传敏感信息。
