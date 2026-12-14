<script setup lang="ts">
import { ref } from 'vue'
import { petIds, type PetId } from '../../shared/pets'
import { pets } from '../pets/catalog'
import { useWorkshop } from '../pets/context'
import Actor from '../pets/Actor.vue'
import ControlIcon from '../pets/ControlIcon.vue'
const w = useWorkshop()
const selected = ref<PetId>(w.canAssign ? w.pet : w.prefs.defaultPet)
function accept() {
  const task = w.task
  if (w.canAssign && task)
    return w.command(
      { type: 'assign', pet: selected.value, taskId: task.id, startedAt: task.startedAt },
      true
    )
  return w.configure({ defaultPet: selected.value }, true)
}
</script>
<template>
  <div class="cp-grid">
    <button
      v-for="id in petIds"
      :key="id"
      class="cp-card"
      :aria-pressed="selected === id"
      :style="{ '--pal': pets[id].color }"
      @click="selected = id"
    >
      <span class="cp-tile-art"
        ><Actor :pet="id" :form="w.profile(id).form" still :pose="selected === id ? 'cheer' : 'idle'"
      /></span>
      <b>{{ pets[id].name }}</b>
      <small
        >{{ pets[id].species
        }}<template v-if="w.prefs.showLevel"> · Lv.{{ w.profile(id).level }}</template></small
      >
      <ControlIcon v-if="selected === id" name="check" />
    </button>
  </div>
  <div class="cp-description">
    <b>{{ pets[selected].trait }}</b>
    <button class="cp-link" @click="w.view('growth', selected)">成长详情 ›</button>
  </div>
  <p class="cp-note" v-if="w.canAssign && w.binding">
    接手{{ pets[w.binding.pieceId].item }}，进度和作品不变。完成过步骤的伙伴都能成长。
  </p>
  <p class="cp-note" v-else>新任务会由默认宠物开工，已结束的作品保持原样。</p>
  <button class="cp-primary" :disabled="w.busy" @click="accept">
    {{ w.canAssign ? '请' + pets[selected].name + '接手' : '将' + pets[selected].name + '设为默认' }}
  </button>
</template>
