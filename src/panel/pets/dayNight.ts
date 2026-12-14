export function periodAt(hour: number) {
  if (hour < 6 || hour >= 22) return 'night'
  if (hour < 9) return 'dawn'
  if (hour < 12) return 'morning'
  if (hour < 14) return 'lunch'
  return hour < 18 ? 'day' : 'dusk'
}
