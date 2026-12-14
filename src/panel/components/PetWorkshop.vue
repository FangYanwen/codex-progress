<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { stages } from '../../shared/pets'
import { useWorkshop } from '../pets/context'
import { pets, stageNames, stationNames } from '../pets/catalog'
import { say } from '../pets/dialogues'
import { festivals } from '../pets/festivals'
import { phaseAt } from '../pets/construction'
import { useReactions } from '../pets/interactions'
import ControlIcon from '../pets/ControlIcon.vue'
import PetScene from '../pets/PetScene.vue'
import Actor from '../pets/Actor.vue'
const emit = defineEmits<{ locate: [id: string] }>()
const w = useWorkshop()
const { effect, play, cancel, pat, resetTouches } = useReactions()
const minimized = computed(() => w.prefs.display === 'collapsed')
const here = computed(() => !minimized.value && w.active && !w.page)
const ready = computed(() => here.value && !w.state.alert)
const profile = computed(() => pets[w.pet])
const reaction = computed(() => (ready.value ? effect.value : ''))
const growing = computed(() => reaction.value === 'level' || reaction.value === 'grow')
const bubble = computed(() => {
  if (!w.prefs.dialogue || !reaction.value) return
  return say(w.pet, reaction.value, w.holiday)
})
const caption = computed(() =>
  w.preview ? '预览 · ' + festivals[w.preview][0] : bubble.value || w.state.label
)
const previousForm = ref<number>()
const form = computed(() =>
  reaction.value === 'grow' && previousForm.value !== undefined ? previousForm.value : w.growth.form
)
const target = ref(0)
const canLocate = computed(() => !!w.state.targets.length || w.state.pose === 'complete')
function locate() {
  if (w.state.pose === 'complete') {
    w.view('report')
    return
  }
  const next = w.state.targets[target.value++ % w.state.targets.length]
  if (next) emit('locate', next.id)
}
const toggle = () => w.configure({ display: minimized.value ? 'expanded' : 'collapsed' })
function activate() {
  if (w.state.alert) locate()
  else if (w.preview) {
    w.preview = undefined
    cancel()
  } else if (growing.value) cancel()
  else if (canLocate.value) locate()
  else w.view('growth')
}
const controls = [
  { icon: 'pick', name: '点名' },
  { icon: 'cheer', name: '加油' },
  { icon: 'station', name: '工位' },
  { icon: 'shelf', name: '收藏' },
] as const
function click(control: (typeof controls)[number]['icon']) {
  if (control === 'cheer') {
    if (ready.value && !growing.value) play('cheer')
  } else w.view(control)
}
function touch() {
  if (!ready.value || growing.value) return
  pat(w.prefs.easterEggs && w.growth.level >= 7)
}
watch(
  () => w.state.targets.map((s) => s.id).join(','),
  () => {
    target.value = 0
  }
)
watch([() => w.pet, () => w.key], resetTouches)
watch(ready, (v) => {
  if (!v) {
    cancel()
    resetTouches()
  }
})
watch(
  () => w.enabledMotion,
  (v) => {
    if (!v && growing.value) cancel()
  }
)
watch(
  () => w.preview,
  (holiday) => {
    if (holiday && ready.value) play('greet')
  }
)
watch(
  () => w.period,
  (p) => {
    if (p === 'dawn' && ready.value && w.state.pose === 'idle') play('stretch')
  }
)
// Replay only on a live edge. A reload creates no level-up or delivery event.
const edge = () => ({
  key: w.key,
  pet: w.pet,
  done: w.state.done,
  complete: w.state.pose === 'complete',
  level: w.growth.level,
  stage: w.growth.stage,
  form: w.growth.form,
  settled: w.binding?.settled,
})
// Stable across a full snapshot, metric tick or unrelated collection update.
// A fresh object on every heartbeat would cancel an in-progress transformation.
const event = computed<ReturnType<typeof edge>>((old) => {
  const next = edge()
  if (old && Object.entries(next).every(([k, v]) => v === old[k as keyof typeof next])) return old
  return next
})
watch(event, (n, o, cleanup) => {
  if (!ready.value) return
  if (n.key !== o.key || n.pet !== o.pet) {
    if (n.key || n.pet !== o.pet) play('arrive')
    else cancel()
    return
  }
  if (!n.key) return
  if (n.complete && !o.complete) {
    if (
      n.settled &&
      !o.settled &&
      n.level > o.level &&
      w.binding?.contributors.includes(n.pet) &&
      w.prefs.levelUpAnimation &&
      w.enabledMotion
    ) {
      if (n.stage > o.stage && n.form !== o.form) {
        previousForm.value = o.form
        play('grow')
        const swap = setTimeout(() => {
          previousForm.value = undefined
        }, 1250)
        cleanup(() => {
          clearTimeout(swap)
          previousForm.value = undefined
        })
      } else play('level')
    } else play('deliver')
  } else if (n.done > o.done) play('finish')
})
</script>
<template>
  <div class="cp-workshop" :class="{ 'cp-mini': minimized }" role="group" aria-label="宠物开发工坊">
    <template v-if="minimized">
      <button class="cp-mini-name" @click="w.view('growth')">
        <span class="cp-portrait"><Actor :pet="w.pet" :form="w.growth.form" still /></span>
        {{ profile.name }} <small v-if="w.prefs.showLevel">Lv.{{ w.growth.level }}</small>
      </button>
      <button class="cp-mini-state" @click="activate">{{ w.state.label }}</button>
      <button class="cp-fold" aria-label="展开工坊" :disabled="w.busy" @click="toggle">
        <ControlIcon name="unfold" />
      </button>
    </template>
    <template v-else>
      <PetScene
        :key="w.key"
        :pet="w.pet"
        :form="form"
        :station="w.room"
        :level="w.growth.level"
        :pose="w.state.pose"
        :effect="reaction"
        :period="w.period"
        :holiday="w.holiday"
        :piece="w.binding?.pieceId"
        :phase="phaseAt(w.state.percent)"
        :animated="w.enabledMotion"
        :paused="!here"
        :ambient="w.prefs.environmentAnimation"
        :eggs="w.prefs.easterEggs"
        :interactive="w.prefs.mouseInteraction"
        :alert="w.state.alert"
        can-open
        @pat="touch"
        @catch="play('catch')"
        @greet="play('greet')"
        @item="w.view('item')"
        @help="locate"
      >
        <button
          class="cp-tag cp-name"
          :title="profile.name + ' · ' + stationNames[w.room] + ' · 成长记录'"
          @click="w.view('growth')"
        >
          {{ profile.name }} <small v-if="w.prefs.showLevel">Lv.{{ w.growth.level }}</small>
        </button>
        <button
          class="cp-tag cp-call"
          :class="{ 'cp-preview': w.preview }"
          :title="w.preview && !w.state.alert ? '结束预览' : (w.state.targets[0]?.title ?? w.state.label)"
          @click="activate"
        >
          <span>{{ w.state.alert ? w.state.label : caption }}</span>
          <ControlIcon v-if="w.preview && !w.state.alert" name="close" />
          <ControlIcon v-else-if="canLocate && !bubble" name="go" />
        </button>
        <button class="cp-tag cp-fold" aria-label="收起工坊" :disabled="w.busy" @click="toggle">
          <ControlIcon name="fold" />
        </button>
        <button v-if="growing" class="cp-unlock" aria-label="跳过升级动画" @click="cancel">
          <b>{{
            reaction === 'grow'
              ? '已成长至' + stageNames[stages[w.growth.stage]]
              : 'Lv.' + w.growth.level + ' · 升级啦'
          }}</b>
          <span>{{ w.growth.rewards[w.growth.level - 1] }} · 跳过</span>
        </button>
      </PetScene>
      <div class="cp-toolbar">
        <button
          v-for="x in controls"
          :key="x.icon"
          @click="click(x.icon)"
          :disabled="x.icon === 'cheer' && (!ready || growing)"
        >
          <ControlIcon :name="x.icon" />{{ x.name }}
          <i
            v-if="x.icon === 'shelf' && w.binding?.settled && w.state.pose === 'complete'"
            aria-hidden="true"
          ></i>
        </button>
      </div>
    </template>
  </div>
</template>
