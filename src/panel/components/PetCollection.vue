<script setup lang="ts">
import { computed, ref } from 'vue'
import { petIds, type PetId } from '../../shared/pets'
import { useWorkshop } from '../pets/context'
import { pets } from '../pets/catalog'
import { phases, phaseAt } from '../pets/construction'
import Collectible from '../pets/Collectible.vue'
import ControlIcon from '../pets/ControlIcon.vue'
const w = useWorkshop()
const pieces = computed(() => w.collection.unlockedPieces)
const selected = ref<PetId>(pieces.value.at(-1) ?? w.pet)
const current = computed(() => w.page === 'item' && w.binding)
const phase = computed(() => phaseAt(w.state.percent))
const id = computed(() => (current.value ? current.value.pieceId : selected.value))
</script>
<template>
  <template v-if="current">
    <div class="cp-piece-show">
      <span><Collectible :piece="id" :phase="phase" :animate="w.enabledMotion" /></span>
    </div>
    <div class="cp-description">
      <b>{{ pets[id].item }}</b
      ><span>{{ phases[phase] }} · {{ w.state.done }}/{{ w.state.steps.length }}</span>
    </div>
    <div class="cp-blueprints">
      <span v-for="(step, i) in phases" :key="step" :aria-current="phase === i ? 'step' : undefined">
        <span><Collectible :piece="id" :phase="i" /></span>{{ step }}
      </span>
    </div>
    <div class="cp-row">
      <span>开工</span><b>{{ pets[current.originalPet].name }}</b>
    </div>
    <div class="cp-row">
      <span>完成过步骤</span><b>{{ current.contributors.map((p) => pets[p].name).join('、') || '暂无' }}</b>
    </div>
    <p class="cp-note" v-if="!current.settled">全部步骤成功完成后点亮收藏，每位完成过步骤的伙伴成长一次。</p>
    <p class="cp-note" v-else>这份作品已入藏。同一任务追加步骤不重复奖励。</p>
    <button v-if="w.state.pose === 'complete'" class="cp-primary" @click="w.view('report')">验收成果</button>
    <button class="cp-link" @click="w.view('shelf')">查看收藏架 ›</button>
  </template>
  <template v-else>
    <div class="cp-description">
      <b>点亮作品</b><span>{{ pieces.length }} / 6</span>
    </div>
    <div class="cp-grid cp-pairs">
      <button
        v-for="key in petIds"
        :key="key"
        class="cp-card"
        :class="{ 'cp-locked': !pieces.includes(key) }"
        :aria-pressed="key === id"
        @click="selected = key"
        :style="{ '--pal': pets[key].color }"
      >
        <span class="cp-tile-art"
          ><Collectible :piece="key" :animate="key === id && pieces.includes(key) && w.enabledMotion"
        /></span>
        <b>{{ pets[key].item }}</b>
        <small>{{ pets[key].name }} · {{ pieces.includes(key) ? '已入藏' : '待点亮' }}</small>
        <ControlIcon :name="pieces.includes(key) ? 'check' : 'lock'" />
      </button>
    </div>
    <p class="cp-note">由{{ pets[id].name }}开工，成功完成一个任务即可点亮{{ pets[id].item }}。</p>
    <button class="cp-primary" :disabled="pieces.length !== 6" @click="w.view('family')">
      {{ pieces.length === 6 ? '查看动态全家福' : '再点亮 ' + (6 - pieces.length) + ' 款解锁全家福' }}
    </button>
  </template>
</template>
