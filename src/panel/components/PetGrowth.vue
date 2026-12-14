<script setup lang="ts">
import { computed } from 'vue'
import { petIds, stages, thresholds, type PetId } from '../../shared/pets'
import { pets, stageNames } from '../pets/catalog'
import { useWorkshop } from '../pets/context'
import ControlIcon from '../pets/ControlIcon.vue'
import Actor from '../pets/Actor.vue'
import PetScene from '../pets/PetScene.vue'
const w = useWorkshop()
const g = computed(() => w.profile(w.inspected))
const pal = computed(() => pets[w.inspected])
const current = computed(() => w.collection.profiles[w.inspected].selectedStage)
const choose = (pet: PetId) => {
  w.inspected = pet
}
</script>
<template>
  <div class="cp-switch">
    <button
      v-for="id in petIds"
      :key="id"
      :aria-label="pets[id].name"
      :title="pets[id].name"
      :aria-pressed="w.inspected === id"
      @click="choose(id)"
    >
      <Actor :pet="id" :form="w.profile(id).form" still />
    </button>
  </div>
  <PetScene
    class="cp-growth"
    :key="w.inspected"
    :pet="w.inspected"
    :level="g.level"
    :form="g.form"
    :station="pal.home"
    :period="w.period"
    :animated="w.enabledMotion"
    :ambient="w.prefs.environmentAnimation"
    pose="complete"
  />
  <div class="cp-description">
    <b>{{ pal.name }} · Lv.{{ g.level }}</b
    ><span>{{ g.level === 10 ? pal.title : stageNames[stages[g.form]] }}</span>
  </div>
  <div class="track"><div class="fill" :style="{ width: g.percent + '%' }"></div></div>
  <div class="cp-description">
    <span>参与完成 {{ g.total }}{{ g.next ? ' / ' + g.next : '' }} 个任务</span
    ><span>{{ g.next ? '下一级' : '已满级' }}</span>
  </div>
  <p v-if="g.next" class="cp-note">再完成 {{ g.next - g.total }} 个任务解锁{{ g.rewards[g.level] }}。</p>
  <h3>成长形态</h3>
  <div class="cp-grid">
    <button
      v-for="(key, i) in stages"
      :key="key"
      class="cp-card"
      :class="{ 'cp-locked': i > g.stage }"
      :aria-pressed="g.form === i"
      :disabled="w.busy || i > g.stage"
      @click="w.command({ type: 'stage', pet: w.inspected, stage: key })"
    >
      <span class="cp-tile-art"><Actor :pet="w.inspected" :form="i" still /></span>
      <b>{{ stageNames[key] }}</b>
      <small>{{ i > g.stage ? 'Lv.' + [1, 4, 8][i] + ' 解锁' : g.form === i ? '使用中' : '切换形态' }}</small>
      <ControlIcon v-if="i > g.stage" name="lock" />
    </button>
  </div>
  <button
    class="cp-link"
    :disabled="w.busy"
    @click="
      w.command({ type: 'stage', pet: w.inspected, stage: current === 'auto' ? stages[g.form] : 'auto' })
    "
  >
    {{ current === 'auto' ? '当前自动成长，点击固定此形态' : '启用自动成长' }}
  </button>
  <details class="cp-rewards">
    <summary>成长奖励 · {{ g.level }} / 10</summary>
    <div v-for="(reward, i) in g.rewards" :key="i" class="cp-row">
      <span>Lv.{{ i + 1 }}　{{ reward }}</span
      ><small>{{ i < g.level ? '已解锁' : thresholds[i] + ' 个任务' }}</small>
    </div>
  </details>
  <button
    class="cp-primary"
    :disabled="w.busy || w.prefs.defaultPet === w.inspected"
    @click="w.configure({ defaultPet: w.inspected })"
  >
    {{ w.prefs.defaultPet === w.inspected ? '已是默认宠物' : '将' + pal.name + '设为默认宠物' }}
  </button>
</template>
