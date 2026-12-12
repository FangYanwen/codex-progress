<script setup lang="ts">
import { useProgress } from './bridge'
import ProgressList from './components/ProgressList.vue'
import SpeedMonitor from './components/SpeedMonitor.vue'
const { state, link, refresh } = useProgress()
</script>

<template>
  <main v-if="state">
    <div v-if="link==='retry'" class="notice" role="status">
      <span>连接中断，显示上次数据</span><button @click="refresh">重试</button>
    </div>
    <ProgressList :task="state.task"/>
    <SpeedMonitor :metrics="state.metrics" :task="state.task" :online="link==='online'"/>
  </main>
  <section v-else class="splash" aria-live="polite">
    <svg width="36" height="36" viewBox="0 0 36 36" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round">
      <path d="M10 29a14 14 0 1 1 16 0"/><path d="M18 19l7-8"/><circle cx="18" cy="19" r="2.2"/>
    </svg>
    <h2>任务进度与速度</h2>
    <p v-if="link==='loading'">正在连接当前对话…</p>
    <p v-else-if="link==='retry'">暂时无法读取进度，正在重试。</p>
    <p v-else>无法绑定当前对话。请从 Codex 本地会话的右侧面板重新打开。</p>
    <button v-if="link==='retry'" @click="refresh">重新连接</button>
  </section>
</template>
