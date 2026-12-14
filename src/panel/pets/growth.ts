import { levelAt, stageAt, stages, thresholds, type PetId, type PetProfile } from '../../shared/pets'
import { pets } from './catalog'

export function progressFor(id: PetId, profile: PetProfile) {
  const total = profile.completedTasks
  const level = levelAt(total)
  const stage = stageAt(level)
  const selected = profile.selectedStage
  const form = selected === 'auto' ? stage : Math.min(stage, stages.indexOf(selected))
  const next = thresholds[level]
  const pet = pets[id]
  const rewards = [
    '基础工位与动作',
    '专属摸头反馈',
    pet.tool,
    '进阶形态',
    '双倍干劲动作',
    pet.trophy,
    pet.effect,
    '成熟形态',
    '星光工具特效',
    pet.title,
  ]
  return { level, stage, form, total, next, percent: next ? (100 * total) / next : 100, rewards }
}
