<script setup lang="ts">
import type { PetPreferences } from '../../shared/pets'
import { useWorkshop } from '../pets/context'
const w = useWorkshop()
const options = [
  ['environmentAnimation', '环境动画'],
  ['dialogue', '互动台词'],
  ['mouseInteraction', '指针注视与点击互动'],
  ['easterEggs', '伙伴彩蛋'],
  ['festivals', '自动节日装饰'],
] as const
function select(key: 'display' | 'lighting', event: Event) {
  void w.configure({ [key]: (event.target as HTMLSelectElement).value } as Partial<PetPreferences>)
}
</script>
<template>
  <section class="cp-settings">
    <h2>开发工作室</h2>
    <label>启用工作室
      <input type="checkbox" role="switch" :checked="w.prefs.enabled" :disabled="w.busy"
        @change="w.configure({ enabled: !w.prefs.enabled })"/>
    </label>
    <template v-if="w.prefs.enabled">
      <label>展示方式
        <select :value="w.prefs.display" :disabled="w.busy" @change="select('display',$event)">
          <option value="expanded">展开</option><option value="collapsed">收起</option>
        </select>
      </label>
      <label>办公室光照
        <select :value="w.prefs.lighting" :disabled="w.busy" @change="select('lighting',$event)">
          <option value="auto">跟随面板主题</option><option value="light">日间</option><option value="dark">夜间</option>
        </select>
      </label>
      <label v-for="[key,title] in options" :key="key">{{ title }}
        <input type="checkbox" role="switch" :checked="w.prefs[key]"
          :disabled="w.busy"
          @change="w.configure({ [key]: !w.prefs[key] })"/>
      </label>
      <p class="helper">开启伙伴彩蛋后，大肥鱼工作时会捧碗吃饭。再开启点击互动，就能连点三次让伙伴挥手。</p>
      <button class="plain" @click="w.view('pick')">选择伙伴 · {{ w.prefs.members.length }} 人 ›</button>
      <button class="plain" @click="w.view('festival')">节日预览 ›</button>
      <p class="helper">工作室显示在概览底部。角色根据当前步骤在本机分工，不切换模型。关闭「显示动画」后保留静态画面。</p>
    </template>
  </section>
</template>
