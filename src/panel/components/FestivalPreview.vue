<script setup lang="ts">
import { ref } from 'vue'
import { festivalIds, festivals, type Festival } from '../pets/festivals'
import { useWorkshop } from '../pets/context'
import { useReactions } from '../pets/interactions'
import PetScene from '../pets/PetScene.vue'
const emit = defineEmits<{ show: [] }>()
const w = useWorkshop()
const id = ref<Festival>(w.holiday ?? 'spring')
const { effect, play } = useReactions()
function select(key: Festival) {
  id.value = key
  play('greet')
}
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
  <PetScene
    :key="id"
    :station="w.room"
    :pet="w.pet"
    :form="w.growth.form"
    :level="w.growth.level"
    :period="w.period"
    :holiday="id"
    :pose="id === 'coder' ? 'code' : 'idle'"
    :effect="effect"
    :animated="w.enabledMotion"
    :ambient="w.prefs.environmentAnimation"
    :interactive="w.prefs.mouseInteraction"
    :eggs="w.prefs.easterEggs"
    @pat="play('pet')"
    @catch="play('catch')"
    @greet="play('greet')"
  />
  <div class="cp-description">
    <b>{{ festivals[id][0] }}</b
    ><span>{{ festivals[id][1] }}</span>
  </div>
  <p class="cp-note">{{ festivals[id][2] }} · 预览不会累积成长</p>
  <div class="cp-grid">
    <button
      v-for="key in festivalIds"
      :key="key"
      class="cp-choice"
      :aria-pressed="id === key"
      @click="select(key)"
    >
      {{ festivals[key][0] }}
    </button>
  </div>
  <div class="cp-description">
    <span>今天 · {{ w.actual ? festivals[w.actual][0] : '无节日' }}</span>
    <button class="cp-link" @click="reset">结束预览</button>
  </div>
  <button class="cp-primary" @click="preview">在当前面板预览{{ festivals[id][0] }}</button>
  <p v-if="w.prefs.display === 'collapsed'" class="cp-note">展开工坊后即可看到装饰。</p>
</template>
