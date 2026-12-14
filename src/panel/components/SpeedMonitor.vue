<script setup lang="ts">
import { computed } from 'vue'
import SpeedChart from './SpeedChart.vue'
import type { Metrics, Settings, Task, Snapshot } from '../../shared/types'
import { ageText, hookHint, speedView } from '../speed'
import { weighted, formatTime } from '../format'
const props = defineProps<{ metrics: Metrics; task?: Task; online: boolean; settings: Settings; clock: number; rejected?: Snapshot['rejected'] }>()
const emit = defineEmits<{change:[patch: Partial<Settings>]}>()
const elapsed = computed(() => props.task ? formatTime((props.task.endedAt ?? props.clock)-props.task.startedAt) : '--')
const latest = computed(() => props.metrics.history.at(-1))
const labels = { average:'近期正文均速', latest:'最新正文速度', request:'最近请求均速' }
const bodies = computed(() => props.metrics.bodies ?? (props.metrics.answer ? [props.metrics.answer] : []))
const view = computed(() => speedView(props.metrics,props.settings.metric,props.clock,props.rejected,props.online))
const fallback = computed(() => view.value.fallback)
const mode = computed(() => view.value.mode)
const warning = computed(() => props.online && hookHint(props.metrics))
const samples = computed(() => mode.value === 'request' ? props.metrics.history.slice(-20) :
  mode.value === 'average' ? weighted(bodies.value,props.settings.window) : bodies.value.slice(-20))
const last = computed(() => samples.value.at(-1))
const caption = computed(() => {
  if (!last.value) return mode.value === 'request' ? '等待请求样本' : '等待有效正文'
  const notes = [ageText(last.value.at,props.clock)]
  if (mode.value==='request') notes.unshift(view.value.requestOld ? '上次请求 · 含等待时间' : '含等待时间')
  else {
    if (mode.value==='average') notes.unshift(Math.min(bodies.value.length,props.settings.window)+' / '+props.settings.window+' 个样本')
    else notes.unshift(props.metrics.answerKind==='progress'?'进度消息':'回答正文')
    notes.unshift(view.value.bodyOld?'上次 · 估算':'估算')
  }
  return notes.join(' · ')
})
function choose(e: Event) {
  emit('change',{metric:(e.target as HTMLSelectElement).value as Settings['metric']})
}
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
  priority:'优先模式', fast:'快速模式', standard:'标准模式', ultrafast:'极速模式', flex:'弹性模式'
} as Record<string,string>)[props.metrics.tier ?? ''])
const label = computed(() => {
  if (!props.online) return '已离线'
  if (warning.value) return '计时待检查'
  if (props.metrics.measuring) return '请求中'
  if (props.metrics.hooksSeen || props.metrics.reading==='ready') return '监测中'
  return props.metrics.reading==='pending' ? '读取中' : '等待数据'
})
interface MetricRow {
  name: string; value?: string; unit: string; icon: string; hint: string
  note?: string; placeholder?: string
}
const rows = computed<MetricRow[]>(() => [
  { name: '最新正文速度', value: props.metrics.answer?.speed.toFixed(1), unit:'token/s',
    note: view.value.bodyOld && props.metrics.answer ? ageText(props.metrics.answer.at, props.clock) : undefined,
    icon:'M1 12 6 7l3 2 6-6M10 3h5v5', hint:'最近有效进度消息或最终回答的正文输出均速，按片段估算' },
  { name: '最近请求均速', value: latest.value?.speed.toFixed(1), unit: 'token/s',
    note: view.value.requestOld && latest.value ? ageText(latest.value.at,props.clock) : undefined,
    icon: 'M1 8h3l2-5 3.5 10L12 7l1 1h2', hint: '最近一次成功模型请求的全部输出量除以请求耗时，包含等待时间' },
  { name: '首 Token 延迟', ...delay.value, placeholder: '采集中',
    unit: 's', icon:'M9.3 1.2 2.8 9h4.3l-.4 5.8L13.2 7H9z' },
  { name: '任务耗时', value: elapsed.value, unit:'', icon:'M8 2a6 6 0 1 1 0 12A6 6 0 1 1 8 2M8 4.5V8l2.5 1.5',hint:'任务首次同步至结束的时间，含工具执行和等待' },
].filter(row => row.name !== labels[mode.value]))
</script>

<template>
  <section class="speed" aria-labelledby="speed-title">
    <header>
      <h2 id="speed-title">输出速度</h2>
      <span class="live" :class="{ muted: !online || (!metrics.hooksSeen && metrics.reading!=='ready'), caution:warning }">{{ label }}</span>
    </header>
    <div class="reading">
      <strong v-if="last">{{last.speed.toFixed(1)}}</strong><strong v-else class="collecting">采集中</strong>
      <span v-if="last">token/s</span>
      <select aria-label="测速指标" :value="fallback?'fallback':settings.metric" @change="choose">
        <option v-if="fallback" value="fallback" disabled>暂显请求均速</option>
        <option v-for="(name,key) in labels" :key="key" :value="key">{{name}}</option>
      </select>
    </div>
    <p class="caption">{{caption}}</p>
    <p v-if="view.reason" class="speed-reason">{{view.reason}}</p>
    <p v-if="warning" class="hook-warning" role="status">{{warning}}</p>
    <SpeedChart :key="mode" :samples="samples" :label="labels[mode]" :compact="settings.compact"/>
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
    <p v-if="online && !warning && !metrics.hooksSeen && !metrics.timing" class="helper">尚未收到请求计时数据，可在插件设置中自检。</p>
    <p v-if="metrics.reading==='unavailable'" class="helper">暂时无法读取会话记录，保留已有数值并自动重试。</p>
  </section>
</template>
