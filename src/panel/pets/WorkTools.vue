<script setup lang="ts">
import { computed } from 'vue'
import SpriteProp from './SpriteProp.vue'
import type { PetId } from '../../shared/pets'
import { signatureJob } from './catalog'
const props = defineProps<{ job: string; pet: PetId; level: number; period?: string; trick?: string }>()
// Atlas index, anchor and size on the actor's 120-unit coordinate system.
const layout: Record<string, number[]> = {
  code: [0, 65, 58, 65],
  work: [0, 65, 58, 65],
  inspect: [1, 80, 44, 52],
  design: [2, 76, 65, 50],
  test: [3, 79, 67, 51],
  api: [4, 56, 75, 70],
  offline: [4, 54, 76, 68],
  data: [5, 86, 68, 49],
  debug: [6, 77, 48, 52],
  publish: [7, 69, 60, 59],
  build: [8, 78, 48, 55],
  write: [9, 61, 69, 67],
  wait: [10, 83, 77, 41],
  idle: [10, 88, 80, 34],
  complete: [11, 85, 76, 37],
}
const obj = computed(() => {
  if (props.trick && !['catch', 'arrive'].includes(props.trick)) return
  if (props.level >= 3 && signatureJob[props.pet] === props.job) return
  return layout[props.job]
})
const label = computed(() => (props.job === 'failed' ? '×' : props.job === 'blocked' ? '!' : ''))
</script>
<template>
  <g class="cp-tools" stroke-linecap="round" stroke-linejoin="round">
    <g v-if="trick === 'catch'" class="cp-net" stroke="#ffdb89" stroke-width="4">
      <SpriteProp :index="9" :x="76" :y="24" :size="73" />
    </g>
    <g v-else-if="label" stroke-width="3">
      <path d="M87 96 103 57" stroke="#6a3622" stroke-width="6" />
      <path d="M87 96 103 57" stroke="#ffc56b" />
      <path
        d="M98 28Q103 20 108 28L132 65Q135 73 127 73H79Q72 73 75 65Z"
        :fill="job === 'failed' ? '#c54250' : '#da7b1d'"
        stroke="#ffdd94"
      />
      <path d="M99 34 80 66H126L105 34Z" fill="none" stroke="#ffd994" stroke-width="1.5" />
      <text x="103" y="63" text-anchor="middle" fill="white" font-size="30" font-weight="bold">{{
        label
      }}</text>
      <g fill="#897b8c" class="cp-bubble"
        ><circle cx="11" cy="63" r="6" /><circle cx="8" cy="57" r="7" /><circle cx="16" cy="54" r="6"
      /></g>
    </g>
    <g
      v-else-if="obj"
      class="cp-prop"
      :class="{ 'cp-held': ['build', 'debug', 'inspect', 'design', 'test', 'write', 'api'].includes(job) }"
      :data-tool="job"
      :data-upgrade="level >= 9 ? 'star' : level >= 3 ? 'brass' : 'basic'"
    >
      <SpriteProp sheet="tools" :index="obj[0]" :x="obj[1]" :y="obj[2]" :size="obj[3]" />
      <g v-if="job === 'code' || job === 'work'">
        <path class="cp-cursor" d="m102 82 8 1" stroke="#e0ffd7" stroke-width="2" />
        <g class="cp-impact" opacity="0">
          <path d="m76 103 16 3 12-6" stroke="#bcffff" stroke-width="3" />
          <path d="m72 97-5-4m9 2-1-5m6 5 4-4" stroke="#fff2ad" stroke-width="2" />
        </g>
      </g>
      <g
        v-if="job === 'debug' || job === 'build'"
        class="cp-impact"
        opacity="0"
        stroke="#fff1aa"
        stroke-width="2.5"
      >
        <path d="M123 58l8-7m-5 14 9-2m-19-10 1-9" />
      </g>
      <path v-if="job === 'offline'" d="M79 77 97 95M79 95 97 77" stroke="#ff7466" stroke-width="6" />
      <path
        v-if="job === 'test'"
        class="cp-tick"
        d="M87 86 91 90 100 79"
        fill="none"
        stroke="#66ffb5"
        stroke-width="3"
      />
      <g v-if="level >= 9" class="cp-glint" fill="#fffbd8">
        <path d="M102 49 105 62 116 65 105 68 102 79 99 68 87 65 99 62Z" />
      </g>
    </g>
    <g v-if="job === 'sleep'" class="cp-bubble"
      ><path d="M84 32h10l-10 10h10M97 12h14L97 26h14" stroke="#fff8d8" stroke-width="4"
    /></g>
    <g v-if="job === 'idle' && period === 'lunch'" stroke="#533445" stroke-width="2.5">
      <path d="M13 111Q30 72 47 111Z" fill="#fff1da" /><path d="M24 111V101H36V111Z" fill="#558773" />
    </g>
  </g>
</template>
