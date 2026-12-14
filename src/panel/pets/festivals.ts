export const festivals = {
  year: ['元旦', '1 月 1 日', '新年的第一束礼花'],
  eve: ['除夕', '农历新年前一天', '贴个福字迎新年'],
  spring: ['春节', '正月初一至初七', '红包和灯笼就位'],
  lantern: ['元宵节', '正月十五', '花灯巡游'],
  tree: ['植树节', '3 月 12 日', '浇一棵小树苗'],
  labour: ['劳动节', '5 月 1 日', '今天的劳动奖章'],
  boat: ['端午节', '五月初五', '划龙舟，吃粽子'],
  love: ['七夕节', '七月初七', '星桥上的纸心'],
  moon: ['中秋节', '八月十五', '月饼配满月'],
  national: ['国庆节', '10 月 1 日至 7 日', '挥舞小旗'],
  coder: ['程序员节', '10 月 24 日', '点击小虫试试'],
  christmas: ['圣诞节', '12 月 24 日至 25 日', '雪夜拆礼物'],
} as const
export type Festival = keyof typeof festivals
export const festivalIds = Object.keys(festivals) as Festival[]
// Local fallback for WebViews without the Chinese calendar. Each row contains
// MMDD for new year, Lantern, Dragon Boat, Qixi and Mid-Autumn, from ICU 2020–2050.
const offline = [
  [125, 208, 625, 825, 1001], // 2020
  [212, 226, 614, 814, 921], // 2021
  [201, 215, 603, 804, 910], // 2022
  [122, 205, 622, 822, 929], // 2023
  [210, 224, 610, 810, 917], // 2024
  [129, 212, 531, 829, 1006], // 2025
  [217, 303, 619, 819, 925], // 2026
  [207, 221, 609, 808, 915], // 2027
  [126, 209, 528, 826, 1003], // 2028
  [213, 227, 616, 816, 922], // 2029
  [202, 216, 605, 805, 912], // 2030
  [123, 206, 624, 824, 1001], // 2031
  [211, 225, 612, 812, 919], // 2032
  [131, 214, 601, 801, 908], // 2033
  [219, 305, 620, 820, 927], // 2034
  [208, 222, 610, 810, 916], // 2035
  [128, 211, 530, 828, 1004], // 2036
  [215, 301, 618, 817, 924], // 2037
  [204, 218, 607, 807, 913], // 2038
  [124, 207, 527, 826, 1002], // 2039
  [212, 226, 614, 814, 920], // 2040
  [201, 215, 603, 803, 910], // 2041
  [122, 205, 622, 822, 928], // 2042
  [210, 224, 611, 811, 917], // 2043
  [130, 213, 531, 731, 1005], // 2044
  [217, 303, 619, 819, 925], // 2045
  [206, 220, 608, 808, 915], // 2046
  [126, 209, 529, 827, 1004], // 2047
  [214, 228, 615, 816, 922], // 2048
  [202, 216, 604, 805, 911], // 2049
  [123, 206, 623, 823, 930], // 2050
]
function calendar() {
  try {
    const f = new Intl.DateTimeFormat('en-u-ca-chinese', {
      timeZone: 'UTC',
      month: 'numeric',
      day: 'numeric',
    })
    if (f.resolvedOptions().calendar === 'chinese') return f
  } catch {
    /* old webview */
  }
}
const formatter = calendar()
function lunarDate(f: Intl.DateTimeFormat, date: Date) {
  const parts = f.formatToParts(date)
  const field = (k: string) => parts.find((p) => p.type === k)?.value
  // Number('6bis') is NaN. Never map leap months to the ordinary month.
  return Number(field('month')) * 100 + Number(field('day'))
}
function approximate(y: number, md: number) {
  const row = offline[y - 2020]
  if (!row) return
  const days = (x: number) => Date.UTC(y, Math.floor(x / 100) - 1, x % 100) / 86400000
  const delta = days(md) - days(row[0])
  if (delta === -1) return 'eve'
  if (delta >= 0 && delta < 7) return 'spring'
  return (['spring', 'lantern', 'boat', 'love', 'moon'] as const)[row.indexOf(md)]
}
export function dateKey(d: Date) {
  return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate()
}
export function festivalAt(
  key: number,
  f: Intl.DateTimeFormat | null | undefined = formatter
): Festival | undefined {
  const y = Math.floor(key / 10000),
    md = key % 10000
  const today = new Date(Date.UTC(y, Math.floor(md / 100) - 1, md % 100, 12))
  let lunar: Festival | undefined
  if (f) {
    try {
      const date = lunarDate(f, today)
      if (date >= 101 && date <= 107) lunar = 'spring'
      else if (date === 115) lunar = 'lantern'
      else if (date === 505) lunar = 'boat'
      else if (date === 707) lunar = 'love'
      else if (date === 815) lunar = 'moon'
      else if (lunarDate(f, new Date(+today + 86400000)) === 101) lunar = 'eve'
    } catch {
      lunar = approximate(y, md)
    }
  } else lunar = approximate(y, md)
  if (lunar) return lunar
  if (md === 101) return 'year'
  if (md === 312) return 'tree'
  if (md === 501) return 'labour'
  if (md >= 1001 && md <= 1007) return 'national'
  if (md === 1024) return 'coder'
  if (md === 1224 || md === 1225) return 'christmas'
}
