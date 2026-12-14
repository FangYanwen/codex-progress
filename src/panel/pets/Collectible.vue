<script setup lang="ts">
import { computed } from 'vue'
import { petIds, type PetId } from '../../shared/pets'
import { artwork, tile } from './art'
import { pets } from './catalog'
import { phases } from './construction'
const props = withDefaults(defineProps<{ piece: PetId; phase?: number; animate?: boolean }>(), {
  phase: 5,
  animate: false,
})
const sprite = computed(() => ({
  backgroundImage: 'url(' + artwork('objects') + ')',
  backgroundPosition: tile(petIds.indexOf(props.piece), 3, 2),
}))
</script>
<template>
  <span
    class="cp-piece"
    :class="{ 'cp-static': !animate || phase !== 5 }"
    :data-piece="piece"
    :data-phase="phase"
    role="img"
    :aria-label="pets[piece].item + ' · ' + phases[phase]"
  >
    <span class="cp-piece-floor"></span>
    <span v-if="!phase" class="cp-blueprint"><span class="cp-object" :style="sprite"></span></span>
    <template v-else>
      <span v-if="phase < 5" class="cp-object cp-guide" :style="sprite"></span>
      <span class="cp-object cp-assembly" :style="sprite"></span>
      <span v-if="phase < 5" class="cp-weld"></span>
      <svg v-else class="cp-detail" viewBox="0 0 100 100" fill="#fff6b4" stroke-linecap="round">
        <g v-if="piece === 'dragon'" class="cp-puff" fill="#fff3df">
          <circle cx="69" cy="7" r="5" />
          <circle cx="58" cy="0" r="7" />
          <circle cx="47" cy="-4" r="4" />
        </g>
        <g v-else-if="piece === 'fox'" transform="translate(50 35)">
          <g class="cp-wind" fill="none" stroke="#fff8e3" stroke-width="2">
            <path d="M-29-7A32 32 0 0 1-9-30M30 7A32 32 0 0 1 10 30" />
          </g>
        </g>
        <g v-else-if="piece === 'whale'" transform="translate(47 46)">
          <g class="cp-wind">
            <circle cx="29" r="3" />
            <circle cy="25" r="2" />
          </g>
        </g>
        <g v-else-if="piece === 'mushroom'" class="cp-jelly">
          <circle cx="14" cy="29" r="3" />
          <circle cx="83" cy="16" r="2" />
          <circle cx="89" cy="63" r="4" />
        </g>
        <path
          v-else-if="piece === 'robotCat'"
          class="cp-salute"
          stroke="#ffec9a"
          stroke-width="3"
          d="M86 27l6-6m-1 13 8-2m-20-9 4-9"
        />
        <path class="cp-glint" d="M21 8 24 19 34 22 24 24 21 35 18 24 8 22 18 19Z" />
      </svg>
    </template>
  </span>
</template>
