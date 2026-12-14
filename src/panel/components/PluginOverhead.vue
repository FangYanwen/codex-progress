<script setup lang="ts">
import type { Overhead } from '../../shared/types'
defineProps<{ cost?: Overhead }>()
</script>

<template>
  <details class="analysis costs">
    <summary>
      <span>插件开销</span>
      <small v-if="cost">{{cost.sync + cost.open + cost.status}} 次工具调用</small>
      <svg class="chevron" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="m4 6 4 4 4-4"/></svg>
    </summary>
    <template v-if="cost">
      <dl>
        <div><dt>进度同步</dt><dd>{{cost.sync}} 次</dd></div>
        <div><dt>其中轻量协议</dt><dd>{{cost.light}} 次</dd></div>
        <div><dt>请求打开面板</dt><dd>{{cost.open}} 次</dd></div>
        <div><dt>主动状态查询</dt><dd>{{cost.status}} 次</dd></div>
        <div><dt>参数与文本回执</dt><dd>{{cost.bytes.toLocaleString('zh-CN')}} 字节</dd></div>
        <div v-if="cost.estimate != null"><dt>交互文本估算</dt><dd>约 {{cost.estimate.toLocaleString('zh-CN')}} Token</dd></div>
        <div><dt>插件额外模型请求</dt><dd>0 次</dd></div>
      </dl>
      <p class="helper">只计当前任务成功的进度工具调用，含重试。面板心跳、Skill、工具定义和任务正文不计入。{{cost.estimate == null ? '本次文本超出估算范围。' : '本地估算不代表套餐扣费。'}}</p>
    </template>
    <p v-else class="helper">等待新版插件收到任务同步。</p>
  </details>
</template>
