<script setup lang="ts">
import { computed, ref, watchEffect, onMounted, onUnmounted } from 'vue'
import type { PetId } from '../../shared/pets'
import { characterArt } from './art'
import { exposure, staticFrame } from './cels'
const props = withDefaults(
  defineProps<{
    pet: PetId
    form?: number
    pose?: string
    effect?: string
    level?: number
    still?: boolean
    paused?: boolean
    offsetMs?: number
  }>(),
  { form: 0, pose: 'idle', effect: '', level: 1 }
)
const src = computed(() => characterArt(props.pet, props.form))
const motion = computed(() => props.effect || props.pose)
const strip = ref<HTMLImageElement>()
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)')
const reduced = ref(reduce.matches)
const readMotion = () => {
  reduced.value = reduce.matches
}
onMounted(() => reduce.addEventListener('change', readMotion))
onUnmounted(() => reduce.removeEventListener('change', readMotion))
watchEffect(
  (clean) => {
    const el = strip.value
    if (!el || props.still || props.paused || reduced.value || !el.animate) return
    const { positions, duration, loop, tool, impact, travel } = exposure(motion.value)
    if (positions.length <= 2) return
    const options: KeyframeAnimationOptions = {
      duration: !loop && props.effect === 'grow' ? 2950 : duration,
      iterations: loop ? Infinity : 1,
      delay: loop ? -(props.offsetMs ?? 0) : 0,
      fill: 'both',
    }
    const root = el.closest('.cp-body')
    const animations = [el.animate(positions, options)]
    if (loop) {
      if (el.parentElement && travel.some((t) => t.transform !== travel[0].transform))
        animations.push(el.parentElement.animate(travel, options))
      const hand = root?.querySelector('.cp-held')
      const key = root?.querySelector('.cp-impact')
      if (hand) animations.push(hand.animate(tool, options))
      if (key) animations.push(key.animate(impact, options))
    }
    // Finish or interrupt all of a pose's tracks together. Do not drive playback
    // with setInterval, server heartbeats, or the number of animation frames.
    const rate = loop && props.level >= 5 && !['idle', 'sleep', 'wait'].includes(props.pose) ? 1.12 : 1
    for (const a of animations) a.playbackRate = rate
    clean(() => animations.forEach((a) => a.cancel()))
  },
  { flush: 'post' }
)
</script>
<template>
  <span
    class="cp-actor"
    aria-hidden="true"
    :data-pet="pet"
    :data-form="form"
    :data-pose="pose"
    :data-trick="effect"
    :class="{ 'cp-frozen': still, 'cp-skilled': level >= 5 }"
  >
    <span class="cp-shadow"></span>
    <span class="cp-body">
      <span class="cp-cel">
        <img
          decoding="sync"
          ref="strip"
          :src="src"
          draggable="false"
          alt=""
          :style="{ transform: staticFrame(motion) }"
        />
      </span>
      <svg v-if="$slots.default" class="cp-props" viewBox="0 0 120 120" aria-hidden="true" fill="none">
        <slot />
      </svg>
    </span>
  </span>
</template>
