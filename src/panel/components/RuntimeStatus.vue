<script setup lang="ts">
import { useId } from 'vue'
import { runtimeLabels, type RuntimeState } from '../runtimeStatus'
defineProps<{ status: RuntimeState; elapsed?: string }>()
const arc = 'request-' + useId()
</script>

<template>
  <span class="runtime" :class="'runtime-'+status">
    <svg :key="status" class="runtime-icon" aria-hidden="true" viewBox="0 0 20 20" width="16" height="16"
      fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
      <template v-if="status==='requesting'">
        <defs>
          <linearGradient :id="arc" x1="3" y1="15" x2="16" y2="4" gradientUnits="userSpaceOnUse">
            <stop stop-color="currentColor" stop-opacity=".12"/>
            <stop offset=".55" stop-color="currentColor" stop-opacity=".7"/>
            <stop offset="1" stop-color="currentColor"/>
          </linearGradient>
        </defs>
        <circle cx="10" cy="10" r="8" opacity=".2" stroke-width="2"/>
        <path class="spin" d="M3.45 14.58a8 8 0 1 1 14.08-7.32" :stroke="'url(#'+arc+')'" stroke-width="2.15"/>
        <path d="M11.4 4.9 5.9 11h3.6l-1 4.1 5.6-6.2h-3.6Z" fill="currentColor" stroke-width=".75"/>
      </template>
      <template v-else-if="status==='received'">
        <circle cx="10" cy="10" r="7.9"/>
        <path class="check" d="m6.15 10.1 2.65 2.65 5.3-5.45" stroke-width="2" pathLength="1"/>
      </template>
      <template v-else-if="status==='waiting'">
        <path d="M6.1 3.2h7.8A4.1 4.1 0 0 1 18 7.3v4a4.1 4.1 0 0 1-4.1 4.1H9l-4.1 2.3.45-2.36A4 4 0 0 1 2 11.3v-4a4.1 4.1 0 0 1 4.1-4.1Z" fill="currentColor" fill-opacity=".08"/>
        <circle v-for="i in 3" :key="i" class="wait-dot" :cx="2.4+i*3.8" cy="9.4" r="1.17" stroke="none"
          fill="currentColor" :style="{animationDelay: (i-1)*.16+'s'}"/>
      </template>
      <template v-else-if="status==='idle'">
        <circle cx="10" cy="10" r="7.9"/>
        <path d="M10 5.45v4.65l3.1 1.95"/>
      </template>
      <template v-else-if="status==='warning'">
        <path d="M8.35 3.66a1.9 1.9 0 0 1 3.3 0l6.57 11.46a1.85 1.85 0 0 1-1.61 2.78H3.39a1.85 1.85 0 0 1-1.61-2.78Z"
          fill="currentColor" fill-opacity=".1"/>
        <path d="M10 7.55v4.05m0 2.68v.05" stroke-width="2"/>
      </template>
      <template v-else-if="status==='complete'">
        <path d="M15.9 8.45A7.6 7.6 0 1 1 11.15 4a5.4 5.4 0 0 0 4.75 4.45Z" fill="currentColor" stroke="none"/>
        <path class="check" d="m5.15 11.15 2.47 2.5 4.72-4.85" stroke="white" stroke-width="1.9" pathLength="1"/>
        <path class="spark" d="M15.6.35c.68 2.83 1.2 3.29 4.05 4.02-2.85.69-3.37 1.19-4.05 4.02-.7-2.83-1.2-3.33-4.05-4.02 2.85-.73 3.35-1.19 4.05-4.02Z"
          fill="currentColor" stroke="none"/>
      </template>
      <template v-else-if="status==='interrupted'">
        <path d="M7 2.6a8 8 0 0 0 0 14.8M13 2.6a8 8 0 0 1 0 14.8"/>
        <path d="M7.8 6.92v6.16m4.4-6.16v6.16" stroke-width="2.3"/>
      </template>
      <g v-else-if="status==='reconnect'" class="renew">
        <path d="M2.4 8a7.9 7.9 0 0 1 14-2.55l1.1 1.68m0-4.2v4.2h-4.2M17.6 12a7.9 7.9 0 0 1-14 2.55l-1.1-1.68m0 4.2v-4.2h4.2"/>
      </g>
      <template v-else>
        <path d="m11.4 4.65 1.3-1.3a3.36 3.36 0 1 1 4.75 4.75l-2.15 2.15m-6.7 5.1-1.3 1.3a3.36 3.36 0 1 1-4.75-4.75L4.7 9.75M6.5 13.5l1.8-1.8m3.4-3.4 1.8-1.8M2.5 2.5l15 15"/>
      </template>
    </svg>
    <span :key="'text-'+status" class="runtime-label" aria-live="polite">{{ runtimeLabels[status] }}</span>
    <span v-if="status==='requesting' && elapsed" class="runtime-elapsed">· {{ elapsed }}</span>
  </span>
</template>
