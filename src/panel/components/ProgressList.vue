<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { statusText, type Step, type Settings, type Task } from '../../shared/types'
import StatusIcon from './StatusIcon.vue'
import { durationOf, formatTime } from '../format'
const props = defineProps<{ task?: Task; settings: Settings; clock: number }>()
const expanded = ref(false)
watch(() => props.task?.startedAt, () => { expanded.value = false })
function duration(s: Step) {
  return durationOf(s, props.clock)
}
const longest = computed(() => steps.value.filter(s => s.status==='completed' && (duration(s) ?? 0)>0)
  .sort((a,b) => duration(b)!-duration(a)!)[0]?.id)
const shown = computed(() => !props.settings.collapse || expanded.value ? steps.value : steps.value.filter(s => s.status!=='completed'))
const list = ref<HTMLOListElement>()
async function locate(id: string) {
  if (!steps.value.some(s=>s.id===id)) return
  if (!shown.value.some(s=>s.id===id)) expanded.value=true
  await nextTick()
  const row=list.value?.children[shown.value.findIndex(s=>s.id===id)]
  const details=row?.querySelector('details')
  if (!row || !details) return
  details.open=true
  details.querySelector('summary')?.focus({preventScroll:true})
  row.scrollIntoView({block:'nearest'})
}
defineExpose({locate})
const steps = computed(() => props.task?.steps ?? [])
const done = computed(() => steps.value.filter(s => s.status==='completed').length)
const percent = computed(() => Math.round(100 * done.value / (steps.value.length || 1)))
const current = computed(() => shown.value.findIndex(s => s.status==='in_progress'))
watch(() => [props.task?.id, current.value].join(':'), async () => {
  await nextTick()
  const el = list.value
  const active = el?.children[current.value] as HTMLElement | undefined
  if (!el || !active) return
  const y = active.offsetTop, height = active.offsetHeight
  if (y < el.scrollTop) el.scrollTop = y
  else if (y + height > el.scrollTop + el.clientHeight) el.scrollTop = y + height - el.clientHeight
}, { immediate: true })
</script>

<template>
  <section class="tasks" aria-labelledby="task-title">
    <header>
      <h2 id="task-title">任务进度</h2>
      <div v-if="steps.length" class="counter" aria-live="polite"><strong>{{ done }}</strong><span>/</span>{{ steps.length }}</div>
    </header>
    <template v-if="steps.length">
      <div class="bar-wrap">
        <div class="track" role="progressbar" aria-label="已完成" :aria-valuenow="percent" aria-valuemin="0" aria-valuemax="100">
          <div class="fill" :style="{width:percent+'%'}"></div>
        </div>
        <span>{{ percent }}%</span>
      </div>
    </template>
    <slot/>
    <template v-if="steps.length">
      <button class="fold" v-if="settings.collapse && done" @click="expanded=!expanded">{{expanded?'收起':'展开'}}已完成的 {{done}} 步</button>
      <ol v-if="shown.length" ref="list">
        <li v-for="s in shown" :key="s.id" :class="s.status" :aria-current="s.status==='in_progress'?'step':undefined">
          <StatusIcon :status="s.status"/>
          <div class="step-text">
            <details>
              <summary>{{s.title}}</summary>
              <small>{{statusText[s.status]}}<template v-if="settings.timers && s.id===longest"> · 已完成步骤中耗时最长</template><template v-if="s.startedAt"> · {{new Date(s.startedAt).toLocaleTimeString('zh-CN')}} 开始</template></small>
            </details>
            <small v-if="s.reason">{{ s.reason }}</small>
          </div>
          <span v-if="settings.timers" class="duration" :class="{longest:s.id===longest}" :title="s.id===longest?'已完成步骤中耗时最长':'累计执行时间'">{{formatTime(duration(s))}}</span>
        </li>
      </ol>
    </template>
    <div v-else class="empty-tasks">
      <StatusIcon status="pending"/>
      <span>开始多步骤任务后，这里会显示进度。</span>
    </div>
  </section>
</template>
