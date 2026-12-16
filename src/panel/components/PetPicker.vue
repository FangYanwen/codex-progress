<script setup lang="ts">
import { computed, ref } from 'vue'
import { crew, type PetId } from '../../shared/pets'
import { portrait } from '../pets/art'
import { pets } from '../pets/catalog'
import { useWorkshop } from '../pets/context'
import ControlIcon from '../pets/ControlIcon.vue'
const w = useWorkshop()
const once = ref(w.canAssign)
const members = ref([...w.prefs.members])
const current = ref<PetId | 'auto'>(w.assigned ?? 'auto')
const temporary = computed(() => once.value && w.canAssign)

function selected(id: PetId) {
  return temporary.value ? current.value === id : members.value.includes(id)
}
function duty(id: PetId) {
  return (temporary.value ? current.value === id : members.value.length === 1 && selected(id))
    ? '负责全部步骤' : pets[id].role
}
function choose(id: PetId) {
  if (temporary.value) current.value = id
  else if (!selected(id)) members.value.push(id)
  else if (members.value.length > 1) members.value = members.value.filter(item => item !== id)
}
async function confirm() {
  if (temporary.value && w.task) {
    if (current.value === (w.assigned ?? 'auto')) return w.view()
    await w.command({ type:'assign', taskId:w.task.id, startedAt:w.task.startedAt, pet:current.value }, true)
  } else {
    await w.configure({ members:[...members.value] }, true)
  }
}
</script>
<template>
  <div v-if="w.canAssign" class="cp-modes">
    <button :aria-pressed="temporary" @click="once=true">本次点名</button>
    <button :aria-pressed="!temporary" @click="once=false">常用小队</button>
  </div>
  <div class="cp-description">
    <b>{{ temporary ? '本次任务' : members.length === 1 ? '单人工作' : '自动分工' }}</b>
    <span v-if="temporary">{{ current === 'auto' ? '跟随步骤' : pets[current].name + ' · 已点名' }}</span>
    <span v-else>已选 {{ members.length }} / {{ crew.length }}</span>
  </div>
  <div class="cp-grid cp-cast">
    <button v-for="id in crew" :key="id" class="cp-card" :aria-pressed="selected(id)"
      :aria-label="pets[id].name+' · '+duty(id)"
      :style="{'--pal':pets[id].tint}" :disabled="w.busy || (!temporary && selected(id) && members.length===1)"
      @click="choose(id)">
      <span class="cp-avatar" :style="portrait(id,true)" aria-hidden="true" />
      <ControlIcon v-if="selected(id)" name="check" />
      <b>{{ pets[id].name }}</b>
      <small>{{ duty(id) }}</small>
    </button>
  </div>
  <div class="cp-description">
    <button class="cp-link" v-if="temporary" @click="current='auto'">恢复自动分工</button>
    <template v-else>
      <button class="cp-link" @click="members=[w.pet]">只留 {{ pets[w.pet].name }}</button>
      <button class="cp-link" @click="members=[...crew]">全员加入</button>
    </template>
  </div>
  <p class="cp-note" v-if="temporary">点名后由她负责本次全部步骤，动作随操作变化。下个任务恢复常用小队。</p>
  <p class="cp-note" v-else>{{ members.length === 1 ? pets[members[0]].name + ' 独立完成所有步骤，随工作切换道具。' : `勾选 1–${crew.length} 人。单人全程参与，多人按步骤接力。` }}{{ w.assigned ? '本次点名仍然有效。' : '' }}</p>
  <button class="cp-primary" :disabled="w.busy" @click="confirm">
    {{ temporary ? (current==='auto' ? '按步骤分工' : '确认点名') : '保存小队' }}
  </button>
  <p class="cp-note">只切换本地动画，不会调用或更改模型。</p>
</template>
