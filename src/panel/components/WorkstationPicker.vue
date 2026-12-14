<script setup lang="ts">
import { computed, ref } from 'vue'
import { stations } from '../../shared/pets'
import { useWorkshop } from '../pets/context'
import { pets, stationNames } from '../pets/catalog'
import { phaseAt } from '../pets/construction'
import Station from '../pets/Station.vue'
import PetScene from '../pets/PetScene.vue'
const w = useWorkshop()
const pick = ref(w.prefs.workstation)
const room = computed(() => (pick.value === 'auto' ? pets[w.pet].home : pick.value))
</script>
<template>
  <PetScene
    :station="room"
    :pet="w.pet"
    :form="w.growth.form"
    :level="w.growth.level"
    :period="w.period"
    :piece="w.binding?.pieceId"
    :phase="phaseAt(w.state.percent)"
    :pose="w.state.pose"
    :animated="w.enabledMotion"
    :ambient="w.prefs.environmentAnimation"
  />
  <div class="cp-description">
    <button class="cp-choice" :aria-pressed="pick === 'auto'" @click="pick = 'auto'">跟随宠物</button>
    <span>{{ pick === 'auto' ? '跟随' : '固定' }} · {{ stationNames[room] }}</span>
  </div>
  <div class="cp-grid cp-pairs">
    <button
      v-for="id in stations"
      :key="id"
      class="cp-card cp-room-card"
      :aria-pressed="pick === id"
      @click="pick = id"
    >
      <span class="cp-room-thumb"><Station :station="id" /></span>
      <b>{{ stationNames[id] }}</b>
    </button>
  </div>
  <div class="cp-description">
    <button class="cp-link" @click="w.view('festival')">节日彩蛋 ›</button><span>保存前仅预览</span>
  </div>
  <button class="cp-primary" :disabled="w.busy" @click="w.configure({ workstation: pick }, true)">
    保存工位
  </button>
</template>
