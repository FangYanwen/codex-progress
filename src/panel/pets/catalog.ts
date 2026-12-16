import { petIds, type PetId } from '../../shared/pets'
import { jobs } from '../../shared/activity'
import { classify } from './classifier'

export type PanelPage = 'pick' | 'festival' | 'report'
type Partner = {
  id: string
  name: string
  role: string
  tint: string
  ink: string
  cheer: string
  greeting: string
}

export const pets: Record<PetId, Partner> = {
  deepseek: {id:'DeepSeek', name:'大肥鱼', role:'数据分析', tint:'#519efd', ink:'#233d88', cheer:'收到，向深处游！', greeting:'摆摆尾巴，收到啦！'},
  gpt:      {id:'GPT', name:'白龙女', role:'程序开发', tint:'#b595ff', ink:'#49325a', cheer:'翅膀就位，一起加油！', greeting:'小翅膀也在和你打招呼！'},
  gemini:   {id:'Gemini', name:'哈基米', role:'界面设计', tint:'#e789dd', ink:'#53243d', cheer:'灵感来了，喵！', greeting:'击个爪，喵！'},
}
export const cast = petIds.map(id => pets[id])

// Assign once from the step. A tool event may change the action, never the team.
export function direct(title: string, step: number, members: PetId[], assigned?: PetId) {
  const tool = classify(title)
  const preferred: PetId = jobs[tool][1]
  const fallback = members[Math.max(0, step) % members.length] ?? 'gpt'
  const pet = assigned ?? (tool !== 'work' && members.includes(preferred) ? preferred : fallback)
  return { pet, tool }
}
