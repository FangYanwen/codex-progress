import type { PetId, WorkstationId } from '../../shared/pets'
export interface PetInfo {
  name: string
  species: string
  trait: string
  home: WorkstationId
  item: string
  tool: string
  trophy: string
  title: string
  color: string
  effect: string
  hello: string
}
export const pets: Record<PetId, PetInfo> = {
  dragon: {
    name: '火苗',
    species: '小龙',
    trait: '热心的机械迷',
    home: 'steam',
    item: '蒸汽小火车',
    tool: '黄铜扳手',
    trophy: '蒸汽台灯',
    title: '蒸汽发明家',
    color: '#88DFC0',
    effect: '喷火小事故',
    hello: '呼！动力满格！',
  },
  rabbit: {
    name: '糯糯',
    species: '月兔',
    trait: '仔细的校对员',
    home: 'library',
    item: '月亮星空灯',
    tool: '星光笔',
    trophy: '月牙沙漏',
    title: '月光守护者',
    color: '#FFBCCE',
    effect: '偷吃胡萝卜',
    hello: '再检查一遍吧！',
  },
  fox: {
    name: '朵朵',
    species: '云狐',
    trait: '灵巧的设计师',
    home: 'sky',
    item: '云端风车',
    tool: '虹彩画笔',
    trophy: '彩虹风铃',
    title: '云间艺术家',
    color: '#BDB6FF',
    effect: '彩云飞溅',
    hello: '灵感来啦！',
  },
  mushroom: {
    name: '菇仔',
    species: '蘑菇精',
    trait: '踏实的修理工',
    home: 'forest',
    item: '萤火蘑菇屋',
    tool: '橡木锤',
    trophy: '嫩芽花盆',
    title: '森林建造师',
    color: '#FFA580',
    effect: '飞帽戏法',
    hello: '嘿咻，再来一次！',
  },
  whale: {
    name: '泡泡',
    species: '星鲸',
    trait: '安静的领航员',
    home: 'ocean',
    item: '星河八音盒',
    tool: '星光探测器',
    trophy: '微型星球',
    title: '银河领航员',
    color: '#92CCFF',
    effect: '巨大气泡',
    hello: '接住一颗星星！',
  },
  robotCat: {
    name: '铆钉',
    species: '机械猫',
    trait: '严谨的工程师',
    home: 'cyber',
    item: '迷你发条机器人',
    tool: '多功能机械臂',
    trophy: '能量核心',
    title: '全栈机械师',
    color: '#83DEE9',
    effect: '螺丝弹射',
    hello: '收到指令！',
  },
}
export const signatureJob: Record<PetId, string> = {
  dragon: 'debug',
  rabbit: 'write',
  fox: 'design',
  mushroom: 'build',
  whale: 'inspect',
  robotCat: 'debug',
}
export const stationNames: Record<WorkstationId, string> = {
  steam: '蒸汽机械工坊',
  library: '月光图书馆',
  sky: '天空设计室',
  forest: '森林木屋',
  ocean: '深海星空站',
  cyber: '赛博实验室',
}
export const stageNames = { baby: '幼年期', advanced: '进阶期', mature: '成熟期' }
export type PanelPage = 'pick' | 'growth' | 'station' | 'shelf' | 'item' | 'family' | 'festival' | 'report'
