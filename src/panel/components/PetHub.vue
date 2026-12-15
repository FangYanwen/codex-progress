<script setup lang="ts">
import { onMounted, onBeforeUnmount, ref, watch, nextTick } from 'vue'
import type { Snapshot } from '../../shared/types'
import { useWorkshop } from '../pets/context'
import ControlIcon from '../pets/ControlIcon.vue'
import PetPicker from './PetPicker.vue'
import PetReport from './PetReport.vue'
import FestivalPreview from './FestivalPreview.vue'
defineProps<{ message: string; snapshot: Snapshot; clock: number }>()
const emit = defineEmits<{ overview: []; stats: [] }>()
const w = useWorkshop()
const dialog = ref<HTMLDialogElement>()
const titles = {
  pick: '选择工作伙伴',
  festival: '节日彩蛋',
  report: '收工报告',
}
onMounted(() => dialog.value?.showModal())
onBeforeUnmount(() => dialog.value?.close())
watch(
  () => w.page,
  async () => {
    await nextTick()
    if (dialog.value) {
      dialog.value.scrollTop = 0
      dialog.value.querySelector('h2')?.focus({ preventScroll: true })
    }
  }
)
function close() {
  dialog.value?.close()
  w.view()
}
function showOverview() {
  close()
  emit('overview')
}
function showStats() {
  close()
  emit('stats')
}
function outside(e: MouseEvent) {
  if (e.target !== dialog.value || !dialog.value) return
  const r = dialog.value.getBoundingClientRect()
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) close()
}
</script>
<template>
  <dialog
    ref="dialog"
    aria-labelledby="cp-title"
    class="cp-dialog"
    @cancel.prevent="close"
    @click="outside"
    :class="{ 'cp-static': !w.enabledMotion }"
  >
    <div class="cp-dialog-top">
      <h2 id="cp-title" tabindex="-1">{{ w.page && titles[w.page] }}</h2>
      <button aria-label="关闭" class="cp-close" @click="close"><ControlIcon name="close" /></button>
    </div>
    <div class="cp-dialog-body">
      <p class="warning" v-if="message" role="alert">{{ message }}</p>
      <PetPicker v-if="w.page === 'pick'" />
      <FestivalPreview
        v-else-if="w.page === 'festival'"
        @show="showOverview"
      />
      <PetReport
        v-else-if="w.page === 'report'"
        :snapshot="snapshot"
        :clock="clock"
        @stats="showStats"
      />
    </div>
  </dialog>
</template>