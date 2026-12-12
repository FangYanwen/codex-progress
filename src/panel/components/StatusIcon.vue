<script setup lang="ts">
import { useId } from 'vue'
import { statusText, type StepStatus } from '../../shared/types'
defineProps<{ status: StepStatus }>()
const gradient = 'arc-' + useId()
</script>

<template>
  <svg :key="status" class="indicator" :class="status" viewBox="0 0 20 20" width="20" height="20"
    fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"
    role="img" :aria-label="statusText[status]">
    <template v-if="status==='completed'">
      <circle cx="10" cy="10" r="8.2" fill="currentColor" stroke="none"/>
      <path class="check" d="M6.25 10.15 8.85 12.7 13.85 7.5" stroke="white" stroke-width="1.85" pathLength="1"/>
    </template>
    <template v-else-if="status==='in_progress'">
      <defs><linearGradient :id="gradient" x1="2" y1="15" x2="15" y2="2" gradientUnits="userSpaceOnUse">
        <stop stop-color="currentColor" stop-opacity=".15"/><stop offset="1" stop-color="currentColor"/>
      </linearGradient></defs>
      <circle cx="10" cy="10" r="7.35" opacity=".18" stroke-width="2.25"/>
      <path class="spin" d="M4.15 14.45A7.35 7.35 0 1 1 16.52 6.61" :stroke="'url(#'+gradient+')'" stroke-width="2.35"/>
      <circle cx="10" cy="10" r="2.3" fill="currentColor" stroke="none"/>
    </template>
    <circle v-else-if="status==='pending'" cx="10" cy="10" r="7.35" stroke-dasharray="2.2 3.57" stroke-dashoffset=".45"/>
    <g v-else>
      <circle cx="10" cy="10" r="7.9" fill="currentColor" fill-opacity=".11"/>
      <path v-if="status==='blocked'" d="M10 5.95v4.6M10 13.77v.06" stroke-width="2"/>
      <path v-else-if="status==='failed'" d="m7.3 7.3 5.4 5.4m0-5.4-5.4 5.4"/>
      <path v-else d="M8 7.35v5.3m4-5.3v5.3" stroke-width="2"/>
    </g>
  </svg>
</template>
