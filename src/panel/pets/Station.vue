<script setup lang="ts">
import { computed } from 'vue'
import type { WorkstationId } from '../../shared/pets'
import { stations } from '../../shared/pets'
import { artwork } from './art'
const props = defineProps<{ station: WorkstationId; period?: string; ambient?: boolean; trophy?: boolean }>()
const index = computed(() => stations.indexOf(props.station))
</script>
<template>
  <span
    class="cp-station"
    :data-station="station"
    :data-light="period"
    :class="{ 'cp-static': !ambient }"
    aria-hidden="true"
  >
    <span
      class="cp-painting"
      :style="{
        backgroundImage: 'url(' + artwork(index < 3 ? 'rooms1' : 'rooms2') + ')',
        backgroundPosition: 'center ' + (index % 3) * 50 + '%',
      }"
    ></span>
    <span class="cp-lighting"></span>
    <span class="cp-motes">
      <i
        v-for="n in 9"
        :key="n"
        :style="{
          '--trail': n % 2 ? '-8px' : '12px',
          left: ((n * 37) % 98) + '%',
          bottom: ((n * 31) % 54) + 12 + '%',
          animationDelay: n * -1.29 + 's',
          animationDuration: 5 + (n % 4) + 's',
        }"
      ></i>
    </span>
    <svg
      v-if="ambient"
      class="cp-atmos"
      viewBox="0 0 360 116"
      preserveAspectRatio="none"
      fill="none"
      stroke-linecap="round"
    >
      <g v-if="station === 'steam'" transform="translate(49 29)">
        <g class="cp-brass" opacity=".65" stroke="#ffdf84">
          <circle r="18.5" stroke-width="2.7" stroke-dasharray="4 5.68" />
          <circle r="14" stroke-dasharray="18 29" />
          <path d="M-6 0H6M0-6V6" />
        </g>
      </g>
      <g v-if="station === 'steam'" class="cp-steam" stroke="#fff1d4" stroke-width="2.5">
        <path d="M37 88Q26 82 38 75T36 56M41 84Q49 75 43 71" />
      </g>
      <g v-else-if="station === 'ocean'" class="cp-bubble" stroke="#f4ffff">
        <circle cx="220" cy="60" r="3.2" />
        <circle cx="207" cy="64" r="1.4" />
        <circle cx="216" cy="48" r="1.6" />
      </g>
      <g v-else-if="station === 'sky' || station === 'forest'" class="cp-shaft" fill="#fffcca" opacity=".17">
        <path d="M164 0H196L106 88H51ZM218 0H244L132 92H115Z" />
      </g>
      <g v-else-if="station === 'cyber'" class="cp-circuit" stroke="#8dfaff" stroke-width="1.4">
        <path d="M0 95H140L161 104H359M25 110H348" />
      </g>
      <g v-else class="cp-twinkle" stroke="#fff4a1" stroke-width="1.8">
        <path d="M214 26v8m-4-4h8M302 40v8m-4-4h8M47 30v8m-4-4h8" />
      </g>
      <g v-if="station === 'sky'" class="cp-cloud">
        <path d="M154 63q-7-6 4-8 3-8 11-5 4-8 11-4 5-1 7 6 10-4 14 3 10 0 11 6Z" fill="#fff" opacity=".48" />
      </g>
      <g v-if="station === 'forest'" class="cp-leaf">
        <path d="M202 14q1-11 14-9-1 10-14 9" fill="#beee50" stroke="#fff3a1" />
        <path d="M202 14 212 8" stroke="#5ca552" />
      </g>
      <g v-if="station === 'ocean'" class="cp-jelly" stroke="#febcfa" opacity=".65" stroke-width=".9">
        <path d="M175 42q8-18 17 0q-7 3-17 0" fill="#ec94f6aa" />
        <path d="M181 44q-3 3-1 7m5-7q-2 5 0 10m4-10q-1 3 1 5" />
      </g>
    </svg>
  </span>
</template>
