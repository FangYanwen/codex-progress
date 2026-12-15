<script setup lang="ts">
import { computed, ref } from 'vue'
import { statusText, type Task } from '../../shared/types'
import { durationOf, formatTime } from '../format'
const props = defineProps<{ task:Task; clock:number }>()
const order = ref('original')
const elapsed = computed(() => formatTime((props.task.endedAt ?? props.clock)-props.task.startedAt))
const items = computed(() => {
  const rows = props.task.steps.map((step,index) => ({step,index,ms:durationOf(step,props.clock)}))
  return order.value==='duration' ? rows.sort((a,b)=>(b.ms ?? -1)-(a.ms ?? -1)) : rows
})
const max = computed(() => Math.max(0,...items.value.map(r=>r.ms ?? 0)))
const stamp = (at?: number) => at == null ? '--' : new Date(at).toLocaleTimeString('zh-CN',{hour12:false})
</script>

<template>
  <section class="analysis times" aria-label="步骤耗时分析">
    <header>
      <h2>步骤耗时</h2>
      <select v-model="order" aria-label="步骤排序">
        <option value="original">原始顺序</option><option value="duration">耗时从长到短</option>
      </select>
    </header>
    <p class="time-total">任务总耗时 <strong>{{elapsed}}</strong></p>
    <div class="breakdown">
      <details v-for="{step,index,ms} in items" :key="step.id" :class="{peak:max>0 && ms===max}">
        <summary>
          <span class="step-number">{{String(index+1).padStart(2,'0')}}</span>
          <span class="step-name">{{step.title}}</span>
          <span class="time-value"><small v-if="max>0 && ms===max">最长</small>{{formatTime(ms)}}</span>
          <svg class="chevron" width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><path d="m4 6 4 4 4-4"/></svg>
          <span class="track"><span class="fill" :style="{width: (ms && max ? ms*100/max : 0)+'%'}"></span></span>
        </summary>
        <div class="time-description">
          {{statusText[step.status]}}
          <br/>开始 {{stamp(step.startedAt)}} · 结束 {{stamp(step.endedAt)}}
          <p v-if="step.reason">{{step.reason}}</p>
        </div>
      </details>
    </div>
    <p class="helper">条形长度相对最长步骤。并行耗时可重叠，缺少独立计时显示 --。</p>
  </section>
</template>
