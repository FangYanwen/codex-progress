import type { PetId } from '../../shared/pets'
import { pets } from './catalog'
import { festivals, type Festival } from './festivals'
const greetings: Record<PetId, string[]> = {
  dragon: ['锅炉已预热！', '加把火，再出发', '龙爪击掌！', '小心烫手哦'],
  rabbit: ['清单准备好啦', '我再核对一遍', '耳朵竖起来了', '交给你啦'],
  fox: ['今天画点什么？', '让我调个颜色', '灵感满满！', '作品出炉啦'],
  mushroom: ['工具装满一包', '嘿咻，搬过来！', '蘑菇帽扶好了', '这回很结实'],
  whale: ['星海一切平静', '捞到一颗星星', '收到你的星光', '星河送给你'],
  robotCat: ['系统启动完毕', '机械臂已就位', '能量补充完毕', '交付程序完成'],
}
export function say(id: PetId, action: string, festival?: Festival) {
  const words = greetings[id]
  const lines: Record<string, string> = {
    arrive: words[0],
    finish: words[1],
    cheer: words[2],
    pet: pets[id].hello,
    deliver: words[3],
    trick: pets[id].effect,
    catch: '抓到小虫啦！',
    stretch: '活动一下～',
    party: '六位伙伴到齐！',
    spring: '给你拜年啦！',
    christmas: '来拆礼物吧！',
  }
  return action === 'greet' && festival ? (lines[festival] ?? festivals[festival][2]) : lines[action]
}
