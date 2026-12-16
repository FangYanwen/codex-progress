<script setup lang="ts">
import { ref } from 'vue'
import { festivalIds, festivals, type Festival } from '../pets/festivals'
import { useWorkshop } from '../pets/context'
import { artwork, portrait } from '../pets/art'
import FestivalDecorations from '../pets/FestivalDecorations.vue'
const emit = defineEmits<{ show: [] }>()
const w = useWorkshop()
const id = ref<Festival>(w.holiday ?? 'spring')
function preview() {
  w.preview = id.value
  emit('show')
}
function reset() {
  w.preview = undefined
  emit('show')
}
</script>
<template>
  <div class="cp-scene cp-sample">
    <img class="cp-room" :src="artwork(w.dark ? 'night' : 'day')" alt="" />
    <span class="cp-stand" :style="portrait(w.pet)" aria-hidden="true" />
    <FestivalDecorations :holiday="id" :ambient="w.enabledMotion && w.prefs.environmentAnimation" />
  </div>
  <div class="cp-description">
    <b>{{ festivals[id][0] }}</b
    ><span>{{ festivals[id][1] }}</span>
  </div>
  <p class="cp-note">{{ festivals[id][2] }} · 仅在本面板预览</p>
  <div class="cp-grid">
    <button
      v-for="key in festivalIds"
      :key="key"
      class="cp-choice"
      :aria-pressed="id === key"
      @click="id=key"
    >
      {{ festivals[key][0] }}
    </button>
  </div>
  <div class="cp-description">
    <span>今天 · {{ w.actual ? festivals[w.actual][0] : '无节日' }}</span>
    <button class="cp-link" @click="reset">结束预览</button>
  </div>
  <button class="cp-primary" @click="preview">在当前面板预览{{ festivals[id][0] }}</button>
  <p v-if="w.prefs.display === 'collapsed'" class="cp-note">展开工作室后即可看到装饰。</p>
</template>
