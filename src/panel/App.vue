<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { defaults } from '../shared/types'
import { hasUpdate } from './format'
import PluginOverhead from './components/PluginOverhead.vue'
import StepTiming from './components/StepTiming.vue'
import TokenUsage from './components/TokenUsage.vue'
import SettingsPanel from './components/SettingsPanel.vue'
import { useProgress } from './bridge'
import ProgressList from './components/ProgressList.vue'
import SpeedMonitor from './components/SpeedMonitor.vue'
import PetWorkshop from './components/PetWorkshop.vue'
import PetHub from './components/PetHub.vue'
import { provideWorkshop } from './pets/context'
const { state, link, inline, active, refresh, message, health, save, saving, diagnose, check, checking, open } = useProgress()
const settings = computed(() => state.value?.settings ?? defaults)
const tab = ref('概览')
const clock = ref(Date.now())
const w = provideWorkshop(state, clock, active, link, saving, save)
const list = ref<InstanceType<typeof ProgressList>>()
watch(() => active.value && link.value==='online', (running,_,cleanup) => {
  if (!running) return
  clock.value = Date.now()
  const timer = setInterval(() => { clock.value = Date.now() },1000)
  cleanup(() => clearInterval(timer))
}, {immediate:true})
watch(() => state.value?.metrics, () => { if (active.value) clock.value = Date.now() })
function navigate(next: string) {
  tab.value = next
  message.value = ''
  window.scrollTo(0,0)
  if (next === '设置') void diagnose()
}
</script>

<template>
  <p v-if="inline" class="helper">可从会话右侧的插件入口打开「任务进度与速度」。</p>
  <main v-else-if="state" :class="{compact:settings.compact,still:!settings.animation}">
    <nav aria-label="面板">
      <button v-for="name in ['概览','统计']" :key="name" :aria-pressed="tab===name" @click="navigate(name)">{{name}}</button>
      <button class="gear" :class="{update:hasUpdate(state.release?.tag)}" :title="hasUpdate(state.release?.tag)?'发现新版 '+state.release?.tag:'插件设置'" aria-label="插件设置" :aria-pressed="tab==='设置'" @click="navigate(tab==='设置'?'概览':'设置')">
        <svg width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" fill="none">
          <path d="M10 2h4l.8 2.6 2.2 1.3 2.6-.6 2 3.4-1.8 2v2.6l1.8 2-2 3.4-2.6-.6-2.2 1.3L14 22h-4l-.8-2.6L7 18.1l-2.6.6-2-3.4 1.8-2v-2.6l-1.8-2 2-3.4 2.6.6 2.2-1.3Z"/>
          <circle cx="12" cy="12" r="3.6"/>
        </svg>
      </button>
    </nav>
    <p v-if="message" class="warning" role="alert">{{message}}</p>
    <div v-if="link==='retry' || link==='offline'" class="notice" role="status">
      <span>连接中断，显示上次数据</span><button @click="refresh">重试</button>
    </div>
    <p v-if="link==='unbound'" class="warning" role="alert">面板绑定已失效，请从会话右侧重新打开。</p>
    <template v-if="tab==='概览'">
      <ProgressList ref="list" :task="state.task" :settings="settings" :clock="clock"/>
      <SpeedMonitor :metrics="state.metrics" :rejected="state.rejected" :settings="settings" :task="state.task" :task-current="state.taskCurrent" :link="link" :clock="clock" @change="save"/>
      <TokenUsage v-if="settings.tokens" :metrics="state.metrics" @expand="navigate('统计')"/>
      <PetWorkshop v-if="settings.pets?.enabled" @locate="list?.locate($event)"/>
    </template>
    <template v-else-if="tab==='统计'">
      <TokenUsage v-if="settings.tokens" :metrics="state.metrics" detailed/>
      <p v-else class="helper">已隐藏 Token 用量，可在设置中开启。</p>
      <PluginOverhead :key="state.task?.startedAt" :cost="state.overhead"/>
      <StepTiming v-if="settings.timers && state.task" :key="state.task.id" :task="state.task" :clock="clock"/>
      <SpeedMonitor :metrics="state.metrics" :rejected="state.rejected" :settings="settings" :task="state.task" :task-current="state.taskCurrent" :link="link" :clock="clock" @change="save"/>
    </template>
    <SettingsPanel v-else :settings="settings" :snapshot="state" :health="health" :online="link==='online'"
      :saving="saving" :checking="checking" @change="save" @diagnose="diagnose" @check="check()" @open="open"/>
    <PetHub v-if="settings.pets?.enabled&&w.page" :message="message" :snapshot="state" :clock="clock" @overview="navigate('概览')" @stats="navigate('统计')"/>
  </main>
  <section v-else class="splash" aria-live="polite">
    <svg width="36" height="36" viewBox="0 0 36 36" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round">
      <path d="M10 29a14 14 0 1 1 16 0"/><path d="M18 19l7-8"/><circle cx="18" cy="19" r="2.2"/>
    </svg>
    <h2>任务进度与速度</h2>
    <p v-if="link==='loading'">正在连接当前对话…</p>
    <p v-else-if="link==='standby'">当前对话已有任务面板。此标签已暂停刷新，可以关闭。</p>
    <p v-else-if="link==='retry' || link==='offline'">暂时无法读取进度，正在重试。</p>
    <p v-else>无法绑定当前对话。请从 Codex 本地会话的右侧面板重新打开。</p>
    <button v-if="link==='retry' || link==='offline'" @click="refresh">重新连接</button>
  </section>
</template>
