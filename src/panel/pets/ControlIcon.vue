<script setup lang="ts">
const paths = {
  pick: 'M6.5 10c0-2 1.6-3.6 3.5-3.6 2 0 3.5 1.6 3.5 3.6 0 1.8 2.8 2.3 2.8 4.5C16.3 18 12 16 10 16s-6.3 2-6.3-1.5c0-2.2 2.8-2.7 2.8-4.5ZM3.4 7.1c-2-1-2.7 2.5-.7 3.2 2.2.8 2.3-2.4.7-3.2Zm3.9-4C5 3 5.7 6.9 7.4 6.7c2.1-.1 1.6-3.6-.1-3.6Zm9.3 4c2-1 2.7 2.5.7 3.2-2.2.8-2.3-2.4-.7-3.2Zm-3.9-4c2.3-.1 1.6 3.8-.1 3.6-2.1-.1-1.6-3.6.1-3.6Z',
  cheer:
    'M9.3 3c.8 4.9 2.3 6.4 7.2 7.2-4.9.9-6.4 2.4-7.2 7.2-.9-4.8-2.4-6.3-7.2-7.2C6.9 9.4 8.4 7.9 9.3 3Zm6.3-1v4m-2-2h4',
  station: 'M3 8h14M2 12V8l2-5h12l2 5v4H2Zm2 0v5m12-5v5M8 3V1.8h4V3',
  shelf: 'M3 4 10 2l7 2v4H3Zm1 4v9h12V8M8 11h4M2 17h16',
  fold: 'M5 10h10',
  unfold: 'm4 7 6 6 6-6',
  close: 'M5 5l10 10M15 5 5 15',
  back: 'm12 4-6 6 6 6',
  go: 'm7 5 5 5-5 5',
  check: 'M3 10l5 5 9-10',
  lock: 'M5 9h10v8H5zM7 9V6a3 3 0 1 1 6 0v3',
}
defineProps<{ name: keyof typeof paths }>()
</script>
<template>
  <svg
    width="16"
    height="16"
    viewBox="0 0 20 20"
    fill="none"
    stroke="currentColor"
    stroke-width="1.55"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <path :d="paths[name]" />
  </svg>
</template>
