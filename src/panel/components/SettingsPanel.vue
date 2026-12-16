<script setup lang="ts">
import { computed, ref } from 'vue'
import { defaults, version, type Settings, type Snapshot, type Health } from '../../shared/types'
import { hasUpdate } from '../format'
import Diagnostics from './Diagnostics.vue'
import WorkshopSettings from './WorkshopSettings.vue'
const props = defineProps<{ settings:Settings; snapshot:Snapshot; health?:Health; online:boolean; saving:boolean; checking:boolean }>()
const emit = defineEmits<{change:[patch:Partial<Settings>]; diagnose:[]; check:[]; open:[url:string]}>()
const groups = [
  {name:'任务进度',items:[['autoOpen','自动尝试打开面板'],['timers','显示步骤耗时'],['collapse','折叠已完成步骤'],['animation','显示动画']]},
  {name:'速度与用量',items:[['filter','过滤异常速度'],['tokens','显示 Token 明细']]},
] as const
const release = computed(() => props.snapshot.release)
const newer = computed(() => hasUpdate(release.value?.tag))
const repo = 'https://github.com/FangYanwen/codex-progress'
const os = computed(() => props.health?.platform==='win32' ? 'windows' : props.health?.platform==='darwin' ? 'macos' : undefined)
function download() {
  const tag = release.value?.tag
  if (tag && os.value) emit('open',repo+'/releases/download/'+tag+'/codex-progress-'+tag.slice(1)+'-'+os.value+'.zip')
}
function select(key: keyof Settings, e: Event) {
  const value = (e.target as HTMLSelectElement).value
  const next = typeof defaults[key]==='number' ? Number(value) : value
  if (key==='days' && Number(next)<props.settings.days) {
    pendingDays.value = Number(next) as Settings['days']
    const input = e.target as HTMLSelectElement
    input.value = String(props.settings.days)
    return
  }
  pendingDays.value = undefined
  emit('change',{[key]:next})
}
const pendingDays = ref<Settings['days']>()
</script>

<template>
  <div class="settings">
    <section v-for="group in groups" :key="group.name">
      <h2>{{group.name}}</h2>
      <template v-if="group.name==='速度与用量'">
        <label>仅统计本轮速度
          <input type="checkbox" role="switch" :checked="settings.turnOnly" :disabled="saving" aria-describedby="scope-help"
            @change="emit('change',{turnOnly:!settings.turnOnly})">
        </label>
        <p class="scope-help" id="scope-help">开启后，正文、请求和首 Token 延迟只显示本轮数据。关闭后恢复近期记录。</p>
      </template>
      <label v-for="[key,title] in group.items" :key="key">{{title}}
        <input type="checkbox" role="switch" :checked="settings[key]" :disabled="saving" @change="emit('change',{[key]:!settings[key]})">
      </label>
      <template v-if="group.name==='速度与用量'">
        <label>主测速指标<select :value="settings.metric" :disabled="saving" @change="select('metric',$event)">
          <option value="average">近期正文均速</option><option value="latest">最新正文速度</option><option value="request">最近请求均速</option>
        </select></label>
        <label>统计窗口<select :value="settings.window" :disabled="saving" @change="select('window',$event)"><option v-for="n in [3,5,10]" :key="n" :value="n">最近 {{n}} 段</option></select></label>
        <label>刷新间隔<select :value="settings.interval" :disabled="saving" @change="select('interval',$event)"><option v-for="n in [1,2,3]" :key="n" :value="n">{{n}} 秒</option></select></label>
      </template>
    </section>
    <section>
      <h2>外观与数据</h2>
      <label>面板主题<select :value="settings.theme" :disabled="saving" @change="select('theme',$event)">
        <option value="auto">跟随 Codex</option><option value="light">浅色</option><option value="dark">深色</option>
      </select></label>
      <label>紧凑模式<input type="checkbox" role="switch" :checked="settings.compact" :disabled="saving" @change="emit('change',{compact:!settings.compact})"></label>
      <label>本地历史保留<select :value="settings.days" :disabled="saving" @change="select('days',$event)"><option v-for="n in [7,14,30]" :key="n" :value="n">{{n}} 天</option></select></label>
      <div v-if="pendingDays" class="warning">将清理 {{pendingDays}} 天前的插件历史，不影响 Codex 会话。
        <button @click="emit('change',{days:pendingDays});pendingDays=undefined">确认</button>
        <button @click="pendingDays=undefined">取消</button>
      </div>
      <button class="plain" :disabled="saving" @click="pendingDays=undefined;emit('change',defaults)">恢复默认设置</button>
    </section>
    <WorkshopSettings v-if="settings.pets"/>
    <Diagnostics :health="health" :snapshot="snapshot" :online="online" @diagnose="emit('diagnose')"/>
    <section>
      <header><h2>版本 v{{version}}</h2><button class="plain" :disabled="checking" @click="emit('check')">{{checking?'检查中…':'检查更新'}}</button></header>
      <label>每天自动检查一次<input type="checkbox" role="switch" :disabled="saving" :checked="settings.daily" @change="emit('change',{daily:!settings.daily})"></label>
      <p class="helper">仅查询 GitHub 公开版本，不发送任务数据，不自动安装。</p>
      <p v-if="release?.error" class="warning">{{release.error}}</p>
      <p v-else-if="release?.tag" class="helper">{{newer?'发现新版 '+release.tag:'已是最新版本'}} · {{new Date(release.at).toLocaleString('zh-CN')}}</p>
      <button class="plain" @click="emit('open',repo+(release?.tag?'/releases/tag/'+release.tag:'/releases/latest'))">查看发布说明 ↗</button>
      <button v-if="os && release?.assets?.includes(os)" class="plain" @click="download">下载{{os==='windows'?' Windows':' Mac'}} 包 ↗</button>
    </section>
  </div>
</template>
