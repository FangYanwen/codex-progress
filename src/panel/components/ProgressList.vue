<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import type { Task } from '../../shared/types'
import StatusIcon from './StatusIcon.vue'

const props = defineProps<{ task?: Task }>()
const list = ref<HTMLOListElement>()
const steps = computed(() => props.task?.steps ?? [])
const done = computed(() => steps.value.filter(s => s.status==='completed').length)
const percent = computed(() => Math.round(100 * done.value / (steps.value.length || 1)))
const current = computed(() => steps.value.findIndex(s => s.status==='in_progress'))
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
      <ol ref="list">
        <li v-for="s in steps" :key="s.id" :class="s.status" :aria-current="s.status==='in_progress'?'step':undefined">
          <StatusIcon :status="s.status"/>
          <div class="step-text">
            <span>{{ s.title }}</span>
            <small v-if="s.reason">{{ s.reason }}</small>
          </div>
        </li>
      </ol>
    </template>
    <div v-else class="empty-tasks">
      <StatusIcon status="pending"/>
      <span>开始多步骤任务后，这里会显示进度。</span>
    </div>
  </section>
</template>
