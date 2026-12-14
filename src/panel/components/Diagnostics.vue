<script setup lang="ts">
import { computed } from 'vue'
import { hookHint } from '../speed'
import { version, type Health, type Snapshot } from '../../shared/types'
const props = defineProps<{ health?:Health; snapshot: Snapshot; online:boolean }>()
defineEmits<{diagnose:[]}>()
const rows = computed(() => {
  const h = props.health, m = props.snapshot.metrics
  const stamp = (at?:number) => at ? new Date(at).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}) : '等待数据'
  return [
    ['MCP 与会话绑定',props.online?'已连接':'连接中断',!props.online],
    ['本地刷新间隔',(props.snapshot.settings?.interval ?? 1)+' 秒',false],
    ['请求计时',m.timing?.missing?'计时待检查':m.measuring?'正在计时':m.history.length?'已有有效计时':'等待数据',!!m.timing?.missing],
    ['本地数据库',!h?'待检测':h.database?'正常':'需要检查',!h?.database],
    ['会话记录',({ready:'读取正常',pending:'读取中',unavailable:'暂不可读'})[m.reading], m.reading==='unavailable'],
    ['请求 Hooks',m.timing?.missing?'缺少有效计时':stamp(m.timing ? m.timing.lastHookAt : h?.hookAt),
      m.timing ? m.timing.missing || !m.timing.lastHookAt : !h?.hookAt],
    ['任务状态更新',stamp(props.snapshot.task?.updatedAt),false],
    ['内置 Skill',!h?'待检测':h.skill?'文件正常':'需要检查',!h?.skill],
    ['组件版本',!h?'待检测':h.version===version && h.manifest===version?'一致':'请重新加载', h?.version!==version || h?.manifest!==version],
  ]
})
</script>
<template>
  <section class="diagnostics">
    <header><h2>运行自检</h2><button class="plain" @click="$emit('diagnose')">重新检测</button></header>
    <dl><div v-for="[name,value,warn] in rows" :key="String(name)"><dt>{{name}}</dt><dd :class="{warn}">{{value}}</dd></div></dl>
    <p v-if="online && hookHint(snapshot.metrics)" class="hook-warning">{{hookHint(snapshot.metrics)}}</p>
    <p v-else-if="!health?.hookAt && !snapshot.metrics.timing?.lastHookAt" class="helper">等待本轮请求回调，完成一次请求后可重新检测。</p>
    <p v-if="snapshot.rejected" class="helper">已略过{{snapshot.rejected==='short'?'不足 750 毫秒的片段':'短时异常突发样本'}}，等待下一段有效正文。</p>
    <p v-if="snapshot.metrics.reading==='unavailable'" class="helper">请确认已在本地会话启用记录，面板会自动重试。</p>
  </section>
</template>
