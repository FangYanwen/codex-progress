<script setup lang="ts">
import { petIds, stations, stages, type PetId, type WorkstationId } from '../../shared/pets'
import { pets, stationNames } from '../pets/catalog'
import { useWorkshop } from '../pets/context'
const w = useWorkshop()
const groups = [
  {
    name: '主题工位',
    items: [
      ['dayNight', '昼夜变化'],
      ['environmentAnimation', '环境动画'],
    ],
  },
  {
    name: '宠物成长',
    items: [
      ['showLevel', '显示宠物等级'],
      ['levelUpAnimation', '升级动画'],
    ],
  },
  {
    name: '趣味互动',
    items: [
      ['dialogue', '显示趣味台词'],
      ['mouseInteraction', '鼠标互动'],
      ['easterEggs', '互动彩蛋'],
      ['festivals', '自动节日装饰'],
    ],
  },
] as const
function selected(e: Event) {
  return (e.target as HTMLSelectElement).value
}
function auto() {
  const stage = w.collection.profiles[w.pet].selectedStage === 'auto' ? stages[w.growth.form] : 'auto'
  void w.command({ type: 'stage', pet: w.pet, stage })
}
</script>
<template>
  <section class="cp-settings">
    <h2>宠物工坊</h2>
    <label
      >启用宠物工坊<input
        type="checkbox"
        role="switch"
        :checked="w.prefs.enabled"
        :disabled="w.busy"
        @change="w.configure({ enabled: !w.prefs.enabled })"
    /></label>
    <template v-if="w.prefs.enabled">
      <label
        >默认宠物<select
          :value="w.prefs.defaultPet"
          :disabled="w.busy"
          @change="w.configure({ defaultPet: selected($event) as PetId })"
        >
          <option v-for="id in petIds" :value="id" :key="id">
            {{ pets[id].name }} · {{ pets[id].species }}
          </option>
        </select></label
      >
      <label
        >展示方式<select
          :value="w.prefs.display"
          :disabled="w.busy"
          @change="w.configure({ display: selected($event) as 'collapsed' | 'expanded' })"
        >
          <option value="expanded">展开</option>
          <option value="collapsed">收起</option>
        </select></label
      >
      <div v-for="group in groups" :key="group.name" class="cp-subgroup">
        <h3>{{ group.name }}</h3>
        <label v-if="group.name === '主题工位'"
          >工位选择<select
            :value="w.prefs.workstation"
            :disabled="w.busy"
            @change="w.configure({ workstation: selected($event) as WorkstationId | 'auto' })"
          >
            <option value="auto">跟随宠物</option>
            <option v-for="room in stations" :key="room" :value="room">{{ stationNames[room] }}</option>
          </select></label
        >
        <label v-for="[k, title] in group.items" :key="k"
          >{{ title }}
          <input
            type="checkbox"
            role="switch"
            :checked="w.prefs[k]"
            :disabled="w.busy"
            @change="w.configure({ [k]: !w.prefs[k] })"
          />
        </label>
        <template v-if="group.name === '宠物成长'">
          <label
            >自动使用最新形态 · {{ pets[w.pet].name
            }}<input
              type="checkbox"
              role="switch"
              :checked="w.collection.profiles[w.pet].selectedStage === 'auto'"
              :disabled="w.busy"
              @change="auto"
          /></label>
          <button class="plain" @click="w.view('growth')">我的宠物 ›</button>
        </template>
      </div>
      <button class="plain" @click="w.view('festival')">节日预览 ›</button>
      <button class="plain" @click="w.view('shelf')">
        我的收藏架 {{ w.collection.unlockedPieces.length }}/6 ›
      </button>
    </template>
    <p class="helper">成长与收藏只保存在本机，关闭工坊或清理任务历史都会保留。</p>
  </section>
</template>
