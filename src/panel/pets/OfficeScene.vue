<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { petIds } from '../../shared/pets'
import { useWorkshop } from './context'
import { pets } from './catalog'
import { artwork, portrait } from './art'
import { startOffice, type Studio, type StudioInput, type StudioCue } from './engine/office'
import FestivalDecorations from './FestivalDecorations.vue'

defineProps<{ line:string }>()
const emit = defineEmits<{ pet:[]; holiday:['catch' | 'greet'] }>()
const w = useWorkshop()
const canvas = ref<HTMLCanvasElement>()
const inView = ref(false)
const ready = ref<'waiting'|'ready'|'error'>('waiting')
const visible = computed(() => w.active && inView.value && !w.page)
const animate = computed(() => visible.value && w.enabledMotion)
const interactive = computed(() => w.prefs.mouseInteraction && !w.state.alert && visible.value)
const input = computed<StudioInput>(() => ({
  index:petIds.indexOf(w.pet), instance:w.key, step:w.target?.id ?? '', pose:w.state.pose,
  work:!w.state.alert && !!w.state.active.length, done:w.state.pose==='complete', alert:w.state.alert,
  tool:w.role.tool, observed:!!w.operation, ratio:w.state.done / (w.state.steps.length || 1),
  interactive:interactive.value, easterEggs:w.prefs.easterEggs,
  visible:visible.value, animate:animate.value, ambient:w.prefs.environmentAnimation, dark:w.dark,
}))
let studio: Studio | undefined
let intersect: IntersectionObserver | undefined
let resize: ResizeObserver | undefined
let previous: StudioInput | undefined
function sync(scene:StudioInput) {
  if (!canvas.value || ready.value==='error') return
  if (previous && (Object.keys(scene) as (keyof StudioInput)[]).every(k => scene[k] === previous?.[k])) return
  previous = scene
  try {
    if (scene.visible) studio ??= startOffice(canvas.value, value => {ready.value = value})
    studio?.update(scene)
  } catch {
    ready.value = 'error'
  }
}
watch(input, sync, { flush:'post' })
onMounted(() => {
  if (!canvas.value) return
  if (typeof IntersectionObserver === 'function') {
    intersect = new IntersectionObserver(entries => {
      const entry = entries[entries.length-1]
      inView.value = !!entry?.isIntersecting && entry.intersectionRatio > 0
    }, { threshold:[0,0.001] })
    intersect.observe(canvas.value)
  } else inView.value = true
  resize = new ResizeObserver(() => studio?.resize())
  resize.observe(canvas.value)
  sync(input.value)
})
onBeforeUnmount(() => {
  intersect?.disconnect()
  resize?.disconnect()
  studio?.stop()
  studio = undefined
})
function aim(event:PointerEvent) {
  if (!interactive.value || !animate.value || event.pointerType === 'touch') return
  const rect = canvas.value?.getBoundingClientRect()
  if (rect?.width && rect.height) studio?.aim((event.clientX-rect.left)/rect.width,(event.clientY-rect.top)/rect.height)
}
function tap(event:MouseEvent) {
  const rect = canvas.value?.getBoundingClientRect()
  if (interactive.value && rect && studio?.hits((event.clientX-rect.left)/rect.width,(event.clientY-rect.top)/rect.height)) emit('pet')
}
function cue(name:StudioCue) { studio?.cue(name) }
defineExpose({ cue })
</script>
<template>
  <div class="cp-scene" :class="{'cp-static':!animate}" :data-state="w.state.pose" :data-actor="w.pet"
    :data-tool="input.work ? input.tool : undefined" :data-origin="input.work ? (input.observed ? 'tool' : 'step') : undefined">
    <canvas ref="canvas" width="640" height="360"
      :aria-label="pets[w.pet].name+' · '+w.state.label"
      :role="interactive ? 'button' : 'img'" :tabindex="interactive ? 0 : -1"
      @pointermove="aim" @pointerleave="studio?.leave()" @pointercancel="studio?.leave()"
      @click="tap" @keydown.enter.prevent="interactive && emit('pet')" @keydown.space.prevent="interactive && emit('pet')"/>
    <template v-if="ready!=='ready'">
      <img class="cp-room" :src="artwork(w.dark ? 'night' : 'day')" alt="" />
      <span class="cp-stand" v-if="inView" aria-hidden="true"
        :class="{ 'cp-desk-right':input.work && input.index===0, 'cp-desk-left':input.work && input.index!==0 }"
        :style="portrait(w.pet)" />
      <span class="cp-tip" v-if="ready==='error'">工作室暂时无法播放</span>
    </template>
    <FestivalDecorations v-if="w.holiday && !w.state.alert" :holiday="w.holiday"
      :complete="w.state.pose==='complete'" :ambient="animate && w.prefs.environmentAnimation"
      :interactive="interactive" @catch="emit('holiday','catch')" @greet="emit('holiday','greet')"/>
    <span v-if="line" role="status" class="cp-tip">{{ line }}</span>
  </div>
</template>
