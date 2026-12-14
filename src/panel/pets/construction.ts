export const phases = ['设计图', '基础零件', '主体结构', '细节组装', '最终装饰', '完成交付'] as const
export function phaseAt(percent: number) {
  if (percent >= 100) return 5
  return percent <= 0 ? 0 : Math.floor(percent / 25) + 1
}
