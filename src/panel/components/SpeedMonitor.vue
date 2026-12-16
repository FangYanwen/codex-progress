<script setup lang="ts">
import { computed } from 'vue'
import SpeedChart from './SpeedChart.vue'
import RuntimeStatus from './RuntimeStatus.vue'
import type { Link } from '../bridge'
import { panelStatus, requestTime } from '../runtimeStatus'
import type { Metrics, Settings, Task, Snapshot, Sample } from '../../shared/types'
import { ageText, hookHint, speedView } from '../speed'
import { weighted, formatTime } from '../format'
const props = defineProps<{ metrics: Metrics; task?: Task; taskCurrent?: boolean; link: Link; settings: Settings; clock: number; rejected?: Snapshot['rejected'] }>()
const online = computed(() => props.link==='online')
const emit = defineEmits<{change:[patch: Partial<Settings>]}>()
const elapsed = computed(() => props.task ? formatTime((props.task.endedAt ?? props.clock)-props.task.startedAt) : '--')
// A new timer or usage counter need not invalidate a chart's existing points.
function stableSeries(source: () => Sample[]) {
  return computed<Sample[]>(previous => {
    const next = source()
    if (previous && previous.length === next.length && next.every((s, i) => {
      const p = previous[i]
      return s.at === p.at && s.tokens === p.tokens && s.durationMs === p.durationMs && s.speed === p.speed
    })) return previous
    return next
  })
}
const requests = stableSeries(() => props.metrics.history)
const latest = computed(() => requests.value.at(-1))
const labels = { average:'近期正文均速', latest:'最新正文速度', request:'最近请求均速' }
const bodies = stableSeries(() => props.metrics.bodies ?? (props.metrics.answer ? [props.metrics.answer] : []))
const view = computed(() => speedView(props.metrics,props.settings.metric,props.clock,props.rejected,online.value))
const fallback = computed(() => view.value.fallback)
const mode = computed(() => view.value.mode)
const warning = computed(() => online.value && hookHint(props.metrics))
const averages = computed(() => weighted(bodies.value,props.settings.window))
const average = computed(() => averages.value.at(-1))
const samples = computed(() => mode.value === 'request' ? requests.value.slice(-20) :
  mode.value === 'average' ? averages.value : bodies.value.slice(-20))
const last = computed(() => samples.value.at(-1))
const size = computed(() => Math.min(bodies.value.length, props.settings.window))
const previousCount = computed(() => props.metrics.currentBodies == null ? undefined :
  Math.max(0, size.value - props.metrics.currentBodies))
const scope = computed(() => props.settings.turnOnly ? '仅本轮' :
  previousCount.value == null || !size.value ? '近期' : previousCount.value ? '含前轮 '+previousCount.value+' 段' : '均为本轮')
const caption = computed(() => {
  if (!last.value) return (props.settings.turnOnly ? '仅本轮 · ' : '') +
    (mode.value === 'request' ? '等待请求样本' : '等待有效正文')
  const notes = [ageText(last.value.at,props.clock)]
  if (mode.value==='request') notes.unshift(view.value.requestOld ? '上次请求 · 含等待时间' : '含等待时间')
  else {
    if (mode.value==='average') notes.unshift(size.value+' / '+props.settings.window+' 段',scope.value)
    else notes.unshift(props.metrics.answerKind==='progress'?'进度消息':'回答正文')
    notes.unshift(view.value.bodyOld?'上次 · 估算':'估算')
  }
  if (mode.value!=='average' && props.settings.turnOnly) notes.unshift('仅本轮')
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
const status = computed(() => panelStatus(props.link,props,props.clock,view.value))
const amount = (v: number) => v.toLocaleString('zh-CN')
const seconds = (ms: number) => (ms/1000).toFixed(3)
const rate = (s?: {speed:number}) => s ? s.speed.toFixed(1)+' token/s' : '--'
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
      <RuntimeStatus :status="status" :elapsed="requestTime(metrics.requestStartedAt,clock)"/>
    </header>
    <div class="reading">
      <strong v-if="last">{{last.speed.toFixed(1)}}</strong><strong v-else class="collecting">采集中</strong>
      <span v-if="last">token/s</span>
      <select aria-label="测速指标" :value="fallback?'fallback':settings.metric" @change="choose">
        <option v-if="fallback" value="fallback" disabled>暂显请求均速</option>
        <option v-for="(name,key) in labels" :key="key" :value="key">{{name}}</option>
      </select>
    </div>
    <details class="basis">
      <summary aria-label="展开或收起本次测速依据"><span class="caption">{{caption}}</span>
        <svg class="chevron" width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><path d="m4 6 4 4 4-4"/></svg>
      </summary>
      <div class="inset">
        <h3>本次测速依据</h3>
        <dl>
          <div><dt>正文窗口范围</dt><dd>{{scope}}</dd></div>
          <div><dt>有效正文样本</dt><dd>{{size}} / {{settings.window}} 段</dd></div>
          <div><dt>累计正文 Token</dt><dd>{{average ? amount(average.tokens) : '--'}}</dd></div>
          <div><dt>累计正文耗时</dt><dd>{{average ? seconds(average.durationMs)+' 秒' : '--'}}</dd></div>
          <div><dt>近期正文均速</dt><dd>{{rate(average)}}</dd></div>
          <div><dt>最新正文速度</dt><dd>{{rate(metrics.answer)}}</dd></div>
          <div><dt>最近请求均速</dt><dd>{{rate(latest)}}</dd></div>
          <div v-if="settings.filter"><dt>连续略过</dt><dd>{{metrics.timing ? metrics.timing.rejected+' 段' : '--'}}</dd></div>
        </dl>
        <p v-if="rejected" class="basis-note">最近一次略过原因 · {{rejected==='short'?'正文不足 750 毫秒':'短时异常突发'}}</p>
        <p class="formula" v-if="last">{{labels[mode]}} · {{mode==='request'?'含等待时间':'估算'}}<br>
          <strong>{{amount(last.tokens)}} ÷ {{seconds(last.durationMs)}} 秒 = {{rate(last)}}</strong>
        </p>
        <p v-else class="basis-note">等待首个有效样本</p>
      </div>
    </details>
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
