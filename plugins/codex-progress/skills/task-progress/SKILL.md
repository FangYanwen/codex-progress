---
name: task-progress
description: 分阶段开发、排查、验证时用右侧面板跟踪任务进度及 token/s。普通问答和单步操作不展开。
---

progress_sync 用唯一短英文 taskId。顺序首发 plan 标题数组，阶段切换及结束发 done 累计完成数。复杂任务用 start+steps、changes 或 update+steps。每个新任务按首次回执判断，shouldOpen=true 才单独调用一次 progress_open。隐藏或心跳超时不补开，不轮询。只测速时查一次 progress_status，panelKnown=false 才打开。用户明确要求打开或重开时可直接调用 progress_open 一次。requested 仅代表已请求。聊天只报重点，面板不可用也继续，勿传敏感信息。
