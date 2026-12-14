<script setup lang="ts">
import { computed } from 'vue'
import { petIds, type PetId } from '../../shared/pets'
import SpriteProp from './SpriteProp.vue'
import { pets, signatureJob } from './catalog'
const props = defineProps<{ pet: PetId; level: number; job: string; effect?: string }>()
const index = computed(() => petIds.indexOf(props.pet))
const showTool = computed(
  () =>
    props.level >= 3 &&
    (props.effect === 'level' ||
      props.effect === 'grow' ||
      (!props.effect && signatureJob[props.pet] === props.job))
)
</script>
<template>
  <g class="cp-accessories" stroke-linecap="round" stroke-linejoin="round">
    <g v-if="showTool" class="cp-upgrade cp-held" :class="{ 'cp-elite': level >= 9 }">
      <SpriteProp sheet="rewards" :index="index" :x="86" :y="48" :size="50" />
    </g>
    <g
      v-if="level >= 9 && (job === 'code' || job === 'work' || effect === 'level')"
      class="cp-light-trail"
      stroke-width="2"
      :stroke="pets[pet].color"
    >
      <path d="M92 108l9-13h10l6-10h7M87 108l-10-7H62M96 108h20l9-6" /><circle cx="124" cy="85" r="2" />
    </g>
    <g
      v-if="pet === 'robotCat' && (job === 'inspect' || job === 'debug')"
      class="cp-scan"
      stroke="#b7ffff"
      stroke-width="1.5"
    >
      <path d="M94 72l37-10v23Z" fill="#63dfff55" /><path d="M121 65v17" />
    </g>
    <g
      v-if="pet === 'whale' && (job === 'wait' || job === 'idle')"
      class="cp-bubble"
      stroke="#bafaff"
      stroke-width="1.5"
    >
      <circle cx="112" cy="54" r="12" fill="#7bdfff44" />
      <path d="m112 46 2 6 6 1-5 4 1 6-5-4-6 3 2-6-4-5 6 1Z" fill="#fff1a0" stroke="none" />
    </g>
    <g v-if="effect === 'trick'" stroke="#35263c" stroke-width="2">
      <g v-if="pet === 'dragon'">
        <g class="cp-flame"
          ><path
            d="M78 67Q98 52 105 38L104 53Q129 44 132 25Q154 68 129 72Q105 74 78 67"
            fill="#ff772b"
            stroke="#ffcc69" /><path d="M95 66Q130 60 136 44Q145 76 95 66" fill="#ffec9a" stroke="none"
        /></g>
        <g class="cp-soot" fill="#302333" stroke="none"
          ><circle cx="50" cy="64" r="9" /><circle cx="73" cy="69" r="13" /><circle cx="30" cy="22" r="4"
        /></g>
      </g>
      <g v-else-if="pet === 'rabbit'" class="cp-carrot">
        <SpriteProp :index="8" :x="71" :y="43" :size="65" />
      </g>
      <g v-else-if="pet === 'fox'" stroke="white" stroke-width="1.5">
        <circle
          v-for="(color, i) in ['#ff96be', '#8ce6ff', '#ffb44a', '#83ec9e', '#a9a0ff']"
          :key="i"
          class="cp-splatter"
          :style="{ '--sx': i * 16 - 38 + 'px', '--sy': -12 - (i % 3) * 14 + 'px' }"
          :cx="i * 9 + 5"
          cy="70"
          :r="4 + (i % 3)"
          :fill="color"
        />
      </g>
      <g v-else-if="pet === 'mushroom'" class="cp-hat">
        <ellipse cx="62" cy="29" rx="46" ry="14" fill="#ffd4ad" />
        <path d="M16 29Q19 -14 66 -12Q106 -12 108 29Q70 15 16 29Z" fill="#f96a4e" /><g
          fill="#fff3cf"
          stroke="none"
          ><ellipse cx="62" cy="5" rx="12" ry="9" /><circle cx="92" cy="11" r="6" /><circle
            cx="31"
            cy="15"
            r="6"
        /></g>
      </g>
      <g v-else-if="pet === 'whale'" class="cp-big-bubble">
        <circle cx="60" cy="65" r="60" stroke="#b6faff" fill="#8be9fd4a" /><path
          d="M17 42Q23 26 44 19"
          stroke="#fff"
          stroke-width="6"
        />
      </g>
      <g v-else class="cp-bolt">
        <path d="M34 13h14v30L41 51 34 43Z" fill="#98badc" /><rect
          x="24"
          y="4"
          width="34"
          height="13"
          rx="6"
          fill="#cee3fd"
        /><path d="m34 22 14 6m-14 2 14 6m-14 2 12 6M41 4v8" />
      </g>
    </g>
    <g v-else-if="effect === 'pet'" class="cp-affection" fill="#ff698e" stroke="white" stroke-width="2">
      <path d="M97 21Q82 9 77 17T97 43Q122 25 116 17T97 21" />
      <path
        v-if="level >= 2"
        :fill="pets[pet].color"
        d="M13 40Q0 23 -6 36Q-9 44 13 56Q30 44 28 34Q23 27 13 40"
      />
    </g>
    <g v-else-if="effect === 'finish'" class="cp-checked">
      <circle cx="105" cy="65" r="17" fill="#11a889" stroke="#d9fff3" stroke-width="2" />
      <path d="m97 65 6 6 11-13" stroke="white" stroke-width="4" />
    </g>
    <g v-if="['level', 'grow', 'deliver', 'party', 'cheer'].includes(effect || '')" class="cp-celebrate">
      <g v-for="i in level === 10 ? 15 : 8" :key="i" :transform="'rotate(' + i * 137.51 + ' 60 62)'">
        <path
          class="cp-sparkle"
          :style="{ animationDelay: (i % 5) * 0.055 + 's' }"
          d="M60-8 63 1 70 4 63 6 60 15 57 6 50 4 57 1Z"
          :fill="i % 3 ? '#ffed8e' : pets[pet].color"
          stroke="#fff8d3"
          stroke-width="1"
        />
      </g>
    </g>
  </g>
</template>
