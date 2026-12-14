<script setup lang="ts">
import { artwork } from './art'
defineProps<{
  index: number
  x: number
  y: number
  size: number
  sheet?: 'tools' | 'rewards' | 'accessories'
}>()
</script>
<template>
  <svg
    :x="x"
    :y="y"
    :width="size"
    :height="size"
    :viewBox="(index % 4) * 100 + ' ' + Math.floor(index / 4) * 100 + ' 100 100'"
    overflow="hidden"
  >
    <image :href="artwork(sheet ?? 'accessories')" width="400" height="300" preserveAspectRatio="none" />
  </svg>
</template>
