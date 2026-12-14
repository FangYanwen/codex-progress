<script setup lang="ts">
import { petIds } from '../../shared/pets'
import { pets } from './catalog'
import { useWorkshop } from './context'
import Actor from './Actor.vue'
import { artwork } from './art'
import { useReactions } from './interactions'
import Collectible from './Collectible.vue'
const w = useWorkshop()
const { effect, play } = useReactions()
</script>
<template>
  <div class="cp-photo" :style="{ backgroundImage: 'url(' + artwork('stage') + ')' }" aria-label="六宠全家福">
    <span v-if="w.enabledMotion && w.prefs.environmentAnimation" class="cp-motes" aria-hidden="true">
      <i
        v-for="i in 8"
        :key="i"
        :style="{
          left: ((i * 37) % 99) + '%',
          bottom: ((i * 31) % 77) + 11 + '%',
          animationDelay: i * -0.75 + 's',
          '--trail': '7px',
        }"
      ></i>
    </span>
    <div class="cp-group">
      <span v-for="(id, i) in petIds" :key="id" :style="{ '--order': i }" :title="pets[id].name">
        <Actor
          :pet="id"
          :form="w.profile(id).form"
          pose="portrait"
          :effect="effect"
          :offset-ms="i * 923"
          :still="!w.enabledMotion"
        />
      </span>
    </div>
    <div class="cp-awards">
      <span v-for="id in petIds" :key="id"><Collectible :piece="id" /></span>
    </div>
  </div>
  <div class="cp-description"><b>六件作品，六位伙伴</b><span>6 / 6</span></div>
  <p class="cp-note">从第一张设计图到最后一颗螺丝，谢谢你带我们一起完成。</p>
  <div class="cp-photo-actions">
    <button class="cp-choice" @click="w.view('shelf')">返回收藏架</button>
    <button class="cp-primary" @click="play('party')">一起欢呼</button>
  </div>
</template>
