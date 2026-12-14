<script setup lang="ts">
import { computed, ref } from 'vue'
import type { Sample } from '../../shared/types'

const props = defineProps<{ samples: Sample[]; label:string; compact:boolean }>()
const selected = ref<number>()
const points = computed(() => {
  const max = Math.max(5, ...props.samples.map(s => s.speed)) * 1.08
  return props.samples.map((s,i) => ({
    ...s, x: props.samples.length < 2 ? 50 : 100*i/(props.samples.length-1),
    y: 57 - (s.speed / max) * 52,
  }))
})
const path = computed(() => points.value.map((p,i) => (i ? 'L' : 'M') + p.x + ',' + p.y).join(' '))
const active = computed(() => points.value[selected.value ?? -1])
const dot = computed(() => active.value ?? points.value.at(-1))
function pinpoint(e: PointerEvent) {
  const rect = (e.currentTarget as HTMLElement).getBoundingClientRect()
  const fraction = Math.max(0, Math.min(1, (e.clientX - rect.left - 5) / (rect.width - 10)))
  selected.value = Math.round(fraction * (points.value.length - 1))
}
function navigate(delta: number) {
  const index = selected.value ?? points.value.length - 1
  selected.value = Math.max(0, Math.min(points.value.length - 1, index + delta))
}
</script>

<template>
  <div class="chart" :class="{ blank: !dot }" :tabindex="dot?0:undefined" role="group"
    :aria-label="label+'，最近 '+samples.length+' 个样本，使用左右方向键查看样本'"
    @pointermove="pinpoint" @pointerdown="pinpoint" @pointerleave="selected=undefined"
    @focus="selected=points.length-1" @blur="selected=undefined" @keydown.left.prevent="navigate(-1)"
    @keydown.right.prevent="navigate(1)" @keydown.esc="selected=undefined">
    <svg aria-hidden="true" width="100%" :height="compact?48:64" viewBox="0 0 100 64" preserveAspectRatio="none">
      <defs>
        <linearGradient id="wash" x1="0" x2="0" y1="0" y2="1">
          <stop stop-color="currentColor" stop-opacity=".17"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/>
        </linearGradient>
      </defs>
      <path v-for="y in [9,33,57]" :key="y" :d="'M0 '+y+'H100'" fill="none" stroke="var(--line)" stroke-dasharray="3 4" vector-effect="non-scaling-stroke"/>
      <template v-if="points.length>1">
        <path :d="path+' L100 64 H0 Z'" fill="url(#wash)"/>
        <path :d="path" stroke="currentColor" fill="none" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linecap="round" stroke-linejoin="round"/>
      </template>
      <path v-if="active" :d="'M'+active.x+' 2V62'" stroke="currentColor" opacity=".4" vector-effect="non-scaling-stroke"/>
    </svg>
    <div v-if="dot" class="dot" :style="{left: dot.x+'%', top: dot.y+'px'}"></div>
    <div v-else class="chart-placeholder">等待有效样本</div>
    <div v-if="active" class="tip" :class="{right:active.x>50}" role="tooltip">
      <strong>{{label}} · {{ active.speed.toFixed(1) }} token/s</strong>
      <span>{{ active.tokens.toLocaleString('zh-CN') }} tokens · {{ (active.durationMs/1000).toFixed(2) }} s</span>
    </div>
  </div>
</template>
