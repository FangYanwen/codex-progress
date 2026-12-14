<script setup lang="ts">
import { computed } from 'vue'
import { type Snapshot } from '../../shared/types'
import { durationOf, formatTime } from '../format'
import { useWorkshop } from '../pets/context'
import { pets } from '../pets/catalog'
import Collectible from '../pets/Collectible.vue'
const p = defineProps<{ snapshot: Snapshot; clock: number }>()
const emit = defineEmits<{ stats: [] }>()
const w = useWorkshop()
const slowest = computed(
  () =>
    w.state.steps
      .map((step) => ({ title: step.title, elapsed: durationOf(step, p.clock) ?? 0 }))
      .filter((step) => step.elapsed > 0)
      .sort((a, b) => b.elapsed - a.elapsed)[0]
)
// Only report data from this task. Never substitute speeds retained from a previous turn.
const last = computed(() => {
  const m = p.snapshot.metrics
  if (!m.answerPrevious && m.timing?.bodyCurrent && m.answer && w.task && m.answer.at >= w.task.startedAt)
    return m.answer
})
</script>
<template>
  <template v-if="w.state.pose === 'complete' && w.task">
    <div v-if="w.binding" class="cp-piece-show">
      <span><Collectible :piece="w.binding.pieceId" :animate="w.enabledMotion" /></span>
    </div>
    <div class="cp-description">
      <b>{{ w.binding ? pets[w.binding.pieceId].item : '任务' }} · 已完成</b
      ><span>{{ w.state.done }} / {{ w.state.steps.length }} 步</span>
    </div>
    <div class="cp-row" v-if="w.settings.timers && w.task.endedAt">
      <span>任务耗时</span><b>{{ formatTime(w.task.endedAt - w.task.startedAt) }}</b>
    </div>
    <div class="cp-row" v-if="w.settings.timers && slowest">
      <span>最久 · {{ slowest.title }}</span
      ><b>{{ formatTime(slowest.elapsed) }}</b>
    </div>
    <div class="cp-row" v-if="w.settings.tokens && snapshot.metrics.outputTokens != null">
      <span>本轮输出</span
      ><b
        >{{ snapshot.metrics.partial ? '至少 ' : ''
        }}{{ snapshot.metrics.outputTokens.toLocaleString('zh-CN') }} tokens</b
      >
    </div>
    <div class="cp-row" v-if="last">
      <span>最新正文 · 估算</span><b>{{ last.speed.toFixed(1) }} token/s</b>
    </div>
    <template v-if="w.binding?.settled">
      <h3>本次参与</h3>
      <button
        v-for="pet in w.binding.contributors"
        :key="pet"
        class="cp-row cp-link"
        @click="w.view('growth', pet)"
      >
        <span>{{ pets[pet].name }} · Lv.{{ w.profile(pet).level }}</span
        ><b>累计 {{ w.profile(pet).total }} 次 ›</b>
      </button>
      <button
        class="cp-primary"
        @click="w.view(w.collection.unlockedPieces.length === 6 ? 'family' : 'shelf')"
      >
        {{
          w.collection.unlockedPieces.length === 6
            ? '查看全家福'
            : '查看收藏架 · ' + w.collection.unlockedPieces.length + '/6'
        }}
      </button>
    </template>
    <button class="cp-link" @click="emit('stats')">查看任务统计 ›</button>
  </template>
  <p class="cp-note" v-else>任务状态已更新，请返回概览查看。</p>
</template>
