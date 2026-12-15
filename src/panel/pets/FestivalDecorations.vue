<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { artwork, tile } from './art'
import { festivalIds, festivals, type Festival } from './festivals'
const props = defineProps<{
  holiday: Festival
  complete?: boolean
  interactive?: boolean
  ambient?: boolean
}>()
const emit = defineEmits<{ catch: []; greet: [] }>()
const caught = ref(false)
watch(
  () => props.holiday,
  () => {
    caught.value = false
  }
)
const propStyle = computed(() => ({
  backgroundImage: 'url(' + artwork('festive') + ')',
  backgroundPosition: tile(festivalIds.indexOf(props.holiday), 4, 3),
}))
function tap() {
  if (props.holiday === 'coder') {
    if (caught.value) return
    caught.value = true
    emit('catch')
  } else emit('greet')
}
</script>
<template>
  <span class="cp-festival" :aria-hidden="!interactive || undefined" :data-festival="holiday" :class="{ 'cp-static': !ambient }">
    <span v-if="holiday === 'coder'" class="cp-rain" aria-hidden="true">
      <i
        v-for="i in 9"
        :key="i"
        :style="{ left: ((i * 33) % 100) + '%', animationDelay: -(i * 1.7) + 's' }"
        >{{ i % 2 ? '10100101' : '011010' }}</i
      >
    </span>
    <span v-else-if="holiday === 'christmas'" class="cp-snow" aria-hidden="true">
      <i
        v-for="i in 16"
        :key="i"
        :style="{ left: ((i * 73) % 100) + '%', animationDelay: -(i * 1.53) + 's' }"
      ></i>
    </span>
    <svg
      v-else-if="['spring', 'eve', 'lantern', 'national', 'year', 'love'].includes(holiday)"
      class="cp-garland"
      aria-hidden="true"
      viewBox="0 0 360 116"
      preserveAspectRatio="none"
      fill="none"
    >
      <path d="M0 0Q90 21 180 0Q270 21 360 0" stroke="#ffde92" />
      <g
        v-for="n in 13"
        :key="n"
        :transform="
          'translate(' + (n * 28 - 18) + ' ' + 9 * Math.abs(Math.sin(((n * 28 - 18) * Math.PI) / 180)) + ')'
        "
      >
        <circle cy="3" r="3.1" :fill="n % 2 ? '#ffe8a5' : holiday === 'love' ? '#ff92c0' : '#ff5646'" />
      </g>
    </svg>
    <span v-else-if="holiday === 'moon'" class="cp-moon"></span>
    <span v-else-if="holiday === 'boat'" class="cp-current"></span>
    <span v-if="holiday === 'coder' && complete" class="cp-success">TASK COMPLETE</span>
    <button
      v-if="!caught" :tabindex="interactive ? 0 : -1"
      class="cp-fest-prop"
      :class="{ 'cp-bug': holiday === 'coder' }"
      :disabled="!interactive"
      :title="festivals[holiday][2]"
      :aria-label="holiday === 'coder' ? '捕捉小虫' : festivals[holiday][0] + '互动'"
      @click="tap"
    >
      <span :style="propStyle"></span>
    </button>
    <span
      v-if="holiday === 'spring' || holiday === 'eve'"
      class="cp-lantern"
      :style="{ backgroundImage: 'url(' + artwork('festive') + ')', backgroundPosition: tile(2, 4, 3) }"
    ></span>
  </span>
</template>