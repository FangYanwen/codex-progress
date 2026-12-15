<script setup lang="ts">
import { computed, onBeforeUnmount, ref, nextTick, watch } from 'vue'
import { useWorkshop } from '../pets/context'
import { pets } from '../pets/catalog'
import { useReactions } from '../pets/interactions'
import { festivals } from '../pets/festivals'
import ControlIcon from '../pets/ControlIcon.vue'
import OfficeScene from '../pets/OfficeScene.vue'

const emit = defineEmits<{ locate:[id:string] }>()
const w = useWorkshop()
const room = ref<InstanceType<typeof OfficeScene>>()
const box = ref<HTMLElement>()
const expanded = ref(false)
const folded = computed(() => w.prefs.display === 'collapsed')
const complete = computed(() => w.state.pose === 'complete')
const targets = computed(() => w.state.targets)
const { effect, play, pat, cancel, resetTouches } = useReactions()
const partner = computed(() => pets[w.pet])
const locked = computed(() => w.state.alert || !!w.page)
const title = computed(() => w.assigned ? '本次点名' : '自动分工')
const hint = computed(() => {
  if (complete.value) return '查看收工报告'
  if (w.state.alert || !w.target) return w.target?.title ?? w.state.label
  const source = w.operation ? '近期工具操作' : '根据步骤推断'
  return source + ' · ' + w.state.label + '\n' + w.target.title + '\n点击定位步骤，小屏为动作示意'
})
const line = computed(() => {
  if (!effect.value || !w.prefs.dialogue || locked.value) return ''
  switch (effect.value) {
    case 'cheer': return partner.value.cheer
    case 'pet': return '好啦，摸到啦。'
    case 'trick': return '转一圈，再出发！'
    case 'catch': return '小虫抓到了！'
    case 'greet': return w.holiday ? festivals[w.holiday][0] + '快乐！' : '你好呀！'
    default: return ''
  }
})
watch(effect, name => { if (name && !locked.value) room.value?.cue(name) })
watch([() => w.key, () => w.pet, locked, folded, () => w.active], () => { cancel(); resetTouches() })
function pet() {
  if (w.prefs.mouseInteraction && !locked.value) pat(w.prefs.easterEggs)
}
async function locate() {
  if (complete.value) return w.view('report')
  if (targets.value[0]) {
    expanded.value = false
    await nextTick()
    emit('locate',targets.value[0].id)
  }
}
function collapse() {
  expanded.value = false
  void w.configure({display:folded.value ? 'expanded' : 'collapsed'})
}
function keydown(e:KeyboardEvent) {
  if (w.page) return
  if (e.key === 'Escape') {
    e.preventDefault()
    expanded.value = false
  }
}
function unlock() {
  window.removeEventListener('keydown', keydown)
  document.documentElement.removeAttribute('data-studio')
  for (const el of suppressed) el.inert = false
  suppressed.clear()
}
const suppressed = new Set<HTMLElement>()
let scrollBeforeZoom = 0
watch(expanded, async full => {
  if (!full) unlock()
  else {
    scrollBeforeZoom = window.scrollY
    for (const other of box.value?.parentElement?.children ?? []) {
      if (other instanceof HTMLElement && other !== box.value && !other.inert && other.tagName !== 'DIALOG') {
        suppressed.add(other)
        other.inert = true
      }
    }
    document.documentElement.setAttribute('data-studio','')
    window.addEventListener('keydown',keydown)
  }
  await nextTick()
  if (!full) window.scrollTo({top:scrollBeforeZoom,behavior:'instant'})
  box.value?.querySelector<HTMLButtonElement>('.cp-zoom')?.focus({preventScroll:true})
})
watch(folded, v => { if (v) expanded.value = false })
onBeforeUnmount(unlock)
</script>
<template>
  <section ref="box" class="cp-studio" :class="{ 'cp-full':expanded,'cp-folded':folded,'cp-static':!w.enabledMotion }"
    aria-label="开发工作室" :role="expanded ? 'dialog' : undefined" :aria-modal="expanded || undefined">
    <div class="cp-inner">
      <div class="cp-heading">
        <h2>开发工作室</h2>
        <button class="cp-state" :class="{'cp-warn':w.state.alert, 'cp-finished':complete}"
          :title="hint"
          :disabled="!complete && !targets.length" @click="locate">
          <span>{{ partner.name }} · {{ w.state.label }}</span>
          <ControlIcon v-if="complete || targets.length" name="go" />
        </button>
        <button v-if="!folded" class="cp-zoom" :aria-label="expanded?'恢复工作室':'放大工作室'"
          :title="expanded?'恢复工作室 (Esc)':'放大工作室'" @click="expanded=!expanded">
          <ControlIcon :name="expanded?'restore':'expand'"/>
        </button>
        <button v-if="!expanded" :aria-label="folded?'展开工作室':'收起工作室'" :aria-expanded="!folded"
          :disabled="w.busy" :title="folded?'展开工作室':'收起工作室'" @click="collapse">
          <ControlIcon :name="folded?'unfold':'fold'"/>
        </button>
      </div>
      <div v-if="!folded" class="cp-body">
        <OfficeScene ref="room" :line="line" @pet="pet" @holiday="play($event)" />
        <div class="cp-controls">
          <button @click="w.view('pick')" :title="title+' · '+partner.name"><ControlIcon name="pick"/>点名</button>
          <button @click="play('cheer')" :disabled="locked || (!w.enabledMotion && !w.prefs.dialogue)">
            <ControlIcon name="cheer"/>加油
          </button>
          <button @click="play('turn')" :disabled="locked || !w.enabledMotion"
            :title="w.enabledMotion ? '转一圈' : '已关闭动画或系统启用了减少动态效果'"><ControlIcon name="turn"/>转身</button>
          <button @click="w.view('festival')" :class="{'cp-previewing':w.preview}">
            <ControlIcon name="festival"/>{{ w.preview ? '预览中' : '节日' }}
          </button>
        </div>
      </div>
    </div>
  </section>
</template>
