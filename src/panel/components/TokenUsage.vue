<script setup lang="ts">
import { computed } from 'vue'
import type { Metrics } from '../../shared/types'
const props = defineProps<{ metrics: Metrics; detailed?: boolean }>()
defineEmits<{expand:[]}>()
const u = computed(() => props.metrics.usage ?? {})
const out = computed(() => u.value.output_tokens ?? props.metrics.outputTokens)
const fmt = (n?: number) => n == null ? '--' : n.toLocaleString('zh-CN')
const part = (x?: number,y?: number) => x != null && y != null && x>=y ? x-y : undefined
const split = computed(() => {
  const {total_tokens:total,input_tokens:input} = u.value
  return total && input!=null ? Math.min(100,100*input/total) : undefined
})
const cache = computed(() => {
  const {input_tokens:input,cached_input_tokens:cached} = u.value
  return input && cached!=null ? (cached*100/input).toFixed(1)+'%' : '--'
})
</script>

<template>
  <section class="usage" :class="{detail:detailed}">
    <header><h2>本轮 Token 用量</h2>
      <strong v-if="detailed">{{fmt(u.total_tokens)}}</strong>
      <button v-else class="plain" @click="$emit('expand')" aria-label="查看本轮用量明细">{{fmt(u.total_tokens)}} <span>›</span></button>
    </header>
    <div class="split" :class="{blank:split==null}"><div v-if="split!=null" :style="{width:split+'%'}"></div></div>
    <div class="legend"><span>输入 {{fmt(u.input_tokens)}}</span><span>输出 {{fmt(out)}}</span></div>
    <p class="helper" v-if="metrics.partial">按已收到的请求汇总，可能不完整。</p>
    <p class="helper" v-else-if="u.total_tokens==null">等待本轮用量记录。</p>
    <template v-if="detailed">
      <dl>
        <div><dt>本插件 Token 用量 <small>估算</small></dt><dd>{{fmt(metrics.pluginTokens)}}</dd></div>
        <div><dt>缓存命中输入</dt><dd>{{fmt(u.cached_input_tokens)}}</dd></div>
        <div><dt>未缓存输入</dt><dd>{{fmt(part(u.input_tokens,u.cached_input_tokens))}}</dd></div>
        <div><dt>输入缓存命中率</dt><dd>{{cache}}</dd></div>
        <div><dt>推理输出</dt><dd>{{fmt(u.reasoning_output_tokens)}}</dd></div>
        <div><dt>其他输出</dt><dd>{{fmt(part(out,u.reasoning_output_tokens))}}</dd></div>
        <div><dt>已记录请求数</dt><dd>{{fmt(metrics.requests)}}</dd></div>
      </dl>
      <p class="helper">插件用量仅估算本轮进度工具的参数与文本回执，不额外计入总量。缓存命中已计入输入，推理已计入输出。用量不代表费用或套餐额度。</p>
    </template>
  </section>
</template>
