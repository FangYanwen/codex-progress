<script setup lang="ts">
import { computed } from 'vue'
import type { PetId } from '../../shared/pets'
import type { Festival } from './festivals'
import SpriteProp from './SpriteProp.vue'
const props = defineProps<{ holiday: Festival; pet: PetId; greeting: boolean }>()
// Attach headwear above the eye line. The whale floats lower than the biped poses.
const head = computed(() =>
  props.pet === 'whale' ? 'translate(7 7)' : props.pet === 'rabbit' ? 'translate(11 5)' : ''
)
const gifts: Partial<Record<Festival, number>> = {
  tree: 4,
  lantern: 5,
  moon: 6,
  labour: 7,
  christmas: 10,
  love: 11,
}
const gift = computed(() => gifts[props.holiday])
</script>
<template>
  <g class="cp-fest-outfit" stroke-linecap="round" stroke-linejoin="round" stroke-width="2">
    <g :transform="head">
      <g v-if="holiday === 'coder'" transform="translate(64 28) rotate(-7)">
        <rect x="-29" y="-10" width="58" height="18" rx="7" fill="#182542" stroke="#5fffe0" />
        <text text-anchor="middle" y="4.5" fill="#a9ffe7" font-size="16" font-weight="bold" letter-spacing="1"
          >1024</text
        >
      </g>
      <g v-else-if="holiday === 'christmas'" transform="rotate(-10 53 21)">
        <SpriteProp :index="0" :x="23" :y="-18" :size="62" />
      </g>
      <g v-else-if="holiday === 'year'" transform="rotate(-14 55 20)">
        <SpriteProp :index="2" :x="32" :y="-15" :size="46" />
      </g>
      <SpriteProp v-else-if="holiday === 'labour'" :index="1" :x="27" :y="-18" :size="60" />
    </g>
    <g v-if="holiday === 'spring' || holiday === 'eve'">
      <path
        v-if="pet === 'rabbit'"
        fill="#e13132"
        stroke="#fdac4b"
        d="M36 77Q56 85 89 77L89 83Q65 94 37 84L9 96 12 83Z"
      />
      <path
        v-if="pet === 'mushroom'"
        d="M14 39Q61 18 107 35L110 42Q57 26 12 48Z"
        fill="#db1d2e"
        stroke="#ffe7a6"
      />
      <template v-if="greeting">
        <g v-if="pet === 'dragon'" class="cp-offer">
          <path d="M82 76Q109 75 118 50L120 62 133 46Q150 87 82 76Z" fill="#fa6223" stroke="#ffce69" />
          <path d="M92 75Q114 78 128 60Q137 78 92 75" fill="#ffec9d" />
          <SpriteProp :index="5" :x="114" :y="13" :size="46" />
        </g>
        <g v-else-if="pet === 'whale'" class="cp-bubble">
          <circle cx="117" cy="55" r="25" stroke="#f8fff7" fill="#b0e5fe79" />
          <path d="M95 49q21 8 41-2l-6 17q-17 8-30 0Z" stroke="#ba6406" fill="#ffcd39" /><ellipse
            cx="116"
            cy="51"
            rx="11"
            ry="7"
            fill="#ffeb9f"
          />
        </g>
        <g v-else-if="pet === 'robotCat' || pet === 'mushroom'" class="cp-offer">
          <g
            v-for="n in pet === 'robotCat' ? 2 : 1"
            :key="n"
            :transform="'translate(' + (n === 2 ? 2 : 95) + ' 47)'"
          >
            <rect width="21" height="58" rx="2" fill="#d1232e" stroke="#fbbe60" />
            <text x="11" y="17" text-anchor="middle" fill="#fff09b" font-size="15" font-weight="bold">
              {{ n === 1 ? '迎' : '纳' }}<tspan x="11" dy="17">{{ n === 1 ? '新' : '百' }}</tspan
              ><tspan x="11" dy="17">{{ n === 1 ? '春' : '福' }}</tspan>
            </text>
          </g>
        </g>
        <g v-else-if="pet === 'fox'" class="cp-bubble">
          <rect
            x="0"
            y="28"
            width="32"
            height="32"
            transform="rotate(45 16 44)"
            rx="3"
            fill="#df1726"
            stroke="#ffe18b"
          />
          <text x="16" y="52" text-anchor="middle" fill="#ffe18b" font-size="21" font-weight="bold">福</text>
        </g>
        <g v-else class="cp-offer"><SpriteProp :index="3" :x="76" :y="62" :size="44" /></g>
      </template>
    </g>
    <g v-else-if="greeting" class="cp-offer">
      <g v-if="gift !== undefined">
        <path v-if="holiday === 'tree'" d="M131 82v5m-2 8v6m-6-16v8" stroke="#96ebff" stroke-width="4" />
        <path v-if="holiday === 'lantern'" d="M86 83 107 42v10" stroke="#ffb257" stroke-width="4" />
        <SpriteProp :index="gift" :x="82" :y="holiday === 'lantern' ? 49 : 58" :size="52" />
      </g>
      <g v-else-if="holiday === 'national'" stroke="#ffe184">
        <path d="M89 100 113 36" stroke-width="4" /><path d="m113 36 33 11-9 26-33-12Z" fill="#e1252c" /><path
          d="m121 42 1 5 4 2-5 1-3 4v-5l-4-3 5 1Z"
          fill="#ffde67"
        />
      </g>
      <g v-else-if="holiday === 'boat'" stroke="#744725" stroke-width="5"
        ><path d="M114 49 71 120" /><path d="M67 118 80 97" stroke-width="12"
      /></g>
    </g>
  </g>
</template>
