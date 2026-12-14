<script setup lang="ts">
import { computed } from 'vue'
import { petIds, type PetId, type WorkstationId } from '../../shared/pets'
import type { Festival } from './festivals'
import { artwork, tile } from './art'
import { pets, stationNames } from './catalog'
import { phases } from './construction'
import Station from './Station.vue'
import Actor from './Actor.vue'
import WorkTools from './WorkTools.vue'
import Collectible from './Collectible.vue'
import GrowthAccessories from './GrowthAccessories.vue'
import FestivalDecorations from './FestivalDecorations.vue'
import FestivalProps from './FestivalProps.vue'
const p = withDefaults(
  defineProps<{
    pet: PetId
    form: number
    station: WorkstationId
    pose?: string
    effect?: string
    level?: number
    period?: string
    holiday?: Festival
    piece?: PetId
    phase?: number
    ambient?: boolean
    animated?: boolean
    interactive?: boolean
    canOpen?: boolean
    eggs?: boolean
    paused?: boolean
    alert?: boolean
  }>(),
  { pose: 'idle', effect: '', level: 1, period: 'day', phase: 0, ambient: true, animated: true, eggs: true }
)
const emit = defineEmits<{ pat: []; item: []; catch: []; greet: []; help: [] }>()
const still = computed(() => !p.animated || p.paused)
const ornament = computed(() => petIds.indexOf(p.pet) + 6)
const action = computed(() => (p.pose === 'idle' && p.period === 'night' ? 'sleep' : p.pose))
</script>
<template>
  <div
    class="cp-scene"
    :data-effect="effect"
    :class="{ 'cp-static': still, 'cp-alert': alert }"
    :data-pose="action"
  >
    <Station :station="station" :ambient="ambient && !still" :period="period" />
    <span
      v-if="level >= 6 && !holiday"
      class="cp-trophy"
      :style="{
        backgroundImage: 'url(' + artwork('rewards') + ')',
        backgroundPosition: tile(ornament, 4, 3),
      }"
      :title="pets[pet].trophy"
    ></span>
    <FestivalDecorations
      v-if="holiday"
      :key="holiday"
      :holiday="holiday"
      :pet="pet"
      :complete="pose === 'complete'"
      :interactive="interactive && !alert && eggs"
      :ambient="ambient && !still"
      @catch="emit('catch')"
      @greet="emit('greet')"
    />
    <span v-if="effect === 'grow' || effect === 'level'" class="cp-aurora"></span>
    <span v-if="effect === 'finish' && piece && !still" class="cp-assembly-flight" aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none" stroke="#fffcce" stroke-width="1.6">
        <path d="M12 1 15 9 23 12 15 15 12 23 9 15 1 12 9 9Z" fill="#ffb52d" />
      </svg>
    </span>
    <component
      :is="interactive || (alert && canOpen) ? 'button' : 'span'"
      class="cp-resident"
      :aria-label="alert ? '查看任务状态' : '摸摸' + pets[pet].name"
      :title="alert ? '查看任务状态' : pets[pet].name + ' · ' + stationNames[station]"
      @click="alert ? canOpen && emit('help') : interactive && emit('pat')"
    >
      <Actor :pet="pet" :form="form" :pose="action" :level="level" :effect="effect" :still="still">
        <WorkTools :job="action" :pet="pet" :level="level" :period="period" :trick="effect" />
        <GrowthAccessories :pet="pet" :level="level" :job="action" :effect="effect" />
        <FestivalProps
          v-if="holiday && !alert"
          :holiday="holiday"
          :pet="pet"
          :greeting="effect === 'greet'"
        />
      </Actor>
    </component>
    <component
      v-if="piece"
      :is="canOpen ? 'button' : 'span'"
      class="cp-build"
      :aria-label="pets[piece].item + ' · ' + phases[phase]"
      :title="pets[piece].item + ' · ' + phases[phase]"
      @click="canOpen && emit('item')"
    >
      <Collectible :piece="piece" :phase="phase" :animate="!still && ambient" />
    </component>
    <slot />
  </div>
</template>
