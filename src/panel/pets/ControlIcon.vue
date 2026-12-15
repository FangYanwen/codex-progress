<script setup lang="ts">
const paths = {
  pick: 'M15 20v-1a6 6 0 0 0-12 0v1M9 4a3.6 3.6 0 1 1 0 7.2A3.6 3.6 0 0 1 9 4ZM16 5a3.3 3.3 0 0 1 0 6.3M17 14a5.2 5.2 0 0 1 4 5v1',
  cheer: 'M11 3c1 6 2 8 8 9-6 1-7 3-8 9-1-6-2-8-8-9 6-1 7-3 8-9ZM19 2v5M16.5 4.5h5M5 18v4M3 20h4',
  turn: 'M5 8.5c-1.75.8-2.6 2-2.6 3.5 0 3.1 4.3 5.4 9.6 5.4s9.6-2.3 9.6-5.4S17.3 6.6 12 6.6H9m3-3.5L8.2 6.6 12 10m0 4 3.8 3.4-3.8 3.5',
  expand: 'M8 3H3v5m13-5h5v5M8 21H3v-5m13 5h5v-5',
  restore: 'M3 8h5V3m13 5h-5V3M3 16h5v5m13-5h-5v5',
  fold: 'M5 12h14',
  unfold: 'M5 9l7 7 7-7',
  close: 'M6 6l12 12M18 6 6 18',
  check: 'M4 12.5 10 18 20 6',
  festival: 'M3 9h18v4H3zM5 13v8h14v-8m-7-4v12M12 9c-5 0-7-1-7-3.4 0-3.9 6-3.6 7 3.4Zm0 0c5 0 7-1 7-3.4 0-3.9-6-3.6-7 3.4Z',
  go: 'm9 5 7 7-7 7',
}
defineProps<{ name: keyof typeof paths }>()
</script>
<template>
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor"
    stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path :d="paths[name]" />
  </svg>
</template>