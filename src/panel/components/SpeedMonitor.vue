<script setup lang="ts">
import { computed, ref, onUnmounted } from 'vue'
import SpeedChart from './SpeedChart.vue'
import type { Metrics, Task } from '../../shared/types'
const props = defineProps<{ metrics: Metrics; task?: Task; online: boolean }>()
const clock = ref(Date.now())
const timer = setInterval(() => { if (props.online && !document.hidden) clock.value = Date.now() }, 1000)
onUnmounted(() => clearInterval(timer))
const elapsed = computed(() => {
  if (!props.task) return '--'
  const total = Math.max(0, Math.floor(((props.task.endedAt ?? clock.value) - props.task.startedAt) / 1000))
  const h = Math.floor(total / 3600), m = Math.floor(total / 60) % 60, s = total % 60
  return (h ? [h,m,s] : [m,s]).map(n => String(n).padStart(2,'0')).join(':')
})
const latest = computed(() => props.metrics.history.at(-1))
const headline = computed(() => {
  const m = props.metrics
  if (m.answer) {
    const progress = m.answerKind === 'progress'
    const when = m.answerPrevious ? '上次' : progress ? '最新' : '本轮'
    return { value: m.answer.speed.toFixed(1), name: when + (progress ? '进度消息均速' : '回答正文均速'),
      note: '估算', hint: '可见文字的 token 数除以该段输出时间。计时过短或短时速度异常时，保留上次有效值。' }
  }
  if (latest.value) return { value: latest.value.speed.toFixed(1), name: '暂显请求均速',
    note: '等待正文', hint: '此会话还没有正文样本，暂时显示最近一次成功请求的均速，包含等待时间。' }
  return { name: '等待首段正文', hint: '收到首个有效样本后自动更新。' }
})
const delay = computed(() => {
  const { ttftMs: ms, ttftKind: kind, ttftPrevious: previous } = props.metrics
  const bound = kind === 'upperBound'
  const note = [previous && '上次', bound ? '上限' : kind === 'estimate' && '估算'].filter(Boolean).join(' · ')
  const hint = bound ? '本轮先调用了工具。首次工具调用生成时，首个 token 已经到达。'
    : kind === 'estimate' ? '从本轮开始到首段文字开始输出的时间。收到 Codex 完成记录后校正。'
      : 'Codex 记录的本轮开始到首个 token 到达的时间。'
  return { value: ms == null ? undefined : (bound ? '≤ ' : '') + ((bound ? Math.ceil(ms / 10) * 10 : ms) / 1000).toFixed(2),
    note, hint: (previous ? '沿用上次有效记录。' : '') + hint }
})
const model = computed(() => props.metrics.model?.replace(/^gpt-/i,'GPT-').replace(/-(astra|sol|terra|luna)$/i, (_, family: string) => ' ' + family[0].toUpperCase() + family.slice(1)))
const tier = computed(() => ({
  priority:'Priority', fast:'Fast', standard:'Standard', ultrafast:'Ultrafast', flex:'Flex'
} as Record<string,string>)[props.metrics.tier ?? ''])
const label = computed(() => {
  if (!props.online) return '已离线'
  if (props.metrics.measuring) return '请求中'
  if (props.metrics.hooksSeen || props.metrics.reading==='ready') return '监测中'
  return props.metrics.reading==='pending' ? '读取中' : '等待数据'
})
interface MetricRow {
  name: string; value?: string; unit: string; icon: string; hint: string
  note?: string; placeholder?: string
}
const rows = computed<MetricRow[]>(() => [
  { name: '最近请求均速', value: latest.value?.speed.toFixed(1), unit: 'token/s',
    icon: 'M1 8h3l2-5 3.5 10L12 7l1 1h2', hint: '最近一次成功模型请求的全部输出量除以请求耗时，包含等待时间' },
  { name: '首 token 延迟', ...delay.value, placeholder: '采集中',
    unit: 's', icon:'M9.3 1.2 2.8 9h4.3l-.4 5.8L13.2 7H9z' },
  { name: '本轮输出', value: props.metrics.outputTokens?.toLocaleString('zh-CN'), unit:'tokens',
    icon:'m8 1.8 6.5 3.4L8 8.6 1.5 5.2z M1.5 8.1 8 11.5l6.5-3.4M1.5 11 8 14.4l6.5-3.4',hint:'本轮累计输出，包括推理和工具调用' },
  { name: '任务耗时', value: elapsed.value, unit:'', icon:'M8 2a6 6 0 1 1 0 12A6 6 0 1 1 8 2M8 4.5V8l2.5 1.5',hint:'任务首次同步至结束的时间，含工具执行和等待' },
])
</script>

<template>
  <section class="speed" aria-labelledby="speed-title">
    <header>
      <h2 id="speed-title">输出速度</h2>
      <span class="live" :class="{ muted: !online || (!metrics.hooksSeen && metrics.reading!=='ready') }">{{ label }}</span>
    </header>
    <div class="reading" :title="headline.hint">
      <strong v-if="headline.value">{{ headline.value }}</strong><strong v-else class="collecting">采集中</strong>
      <span v-if="headline.value">token/s</span>
    </div>
    <p class="caption">{{ headline.name }}<span v-if="headline.note">{{ headline.note }}</span></p>
    <SpeedChart :samples="metrics.history"/>
    <dl>
      <div v-for="row in rows" :key="row.name" :title="row.hint">
        <dt><svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path :d="row.icon"/>
        </svg>{{ row.name }}<small v-if="row.note">{{ row.note }}</small></dt>
        <dd>{{ row.value ?? row.placeholder ?? '--' }}<span v-if="row.unit && row.value">{{ row.unit }}</span></dd>
      </div>
    </dl>
    <footer v-if="model">
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.35" aria-hidden="true">
        <path d="M6.6 2.5c.8 4.2 1.6 5 5.8 5.8-4.2.8-5 1.6-5.8 5.8-.8-4.2-1.6-5-5.8-5.8 4.2-.8 5-1.6 5.8-5.8ZM12.8 1.4v3.8m-1.9-1.9h3.8"/>
      </svg>
      <span>{{ model }}</span><small v-if="tier">{{ tier }}</small>
    </footer>
    <p v-if="!metrics.hooksSeen" class="helper">尚未收到请求计时数据。请在「设置 → Hooks」中检查插件授权。</p>
    <p v-if="metrics.reading==='unavailable'" class="helper">暂时无法读取会话记录，保留已有数值并自动重试。</p>
  </section>
</template>
