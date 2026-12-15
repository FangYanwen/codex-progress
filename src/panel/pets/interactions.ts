import { ref, onBeforeUnmount } from 'vue'
import type { StudioCue } from './engine/office'
const lengths: Record<StudioCue, number> = {
  turn: 1680, pet: 1250, cheer: 1350, trick: 1850, catch: 1260, greet: 1900,
}
export function useReactions() {
  const effect = ref<StudioCue | ''>('')
  let timer: ReturnType<typeof setTimeout> | undefined
  let touchAt = 0,
    count = 0,
    lastTrick = 0
  function resetTouches() {
    touchAt = 0
    count = 0
    lastTrick = 0
  }
  function cancel() {
    clearTimeout(timer)
    effect.value = ''
  }
  function play(name: StudioCue) {
    if (effect.value === name) return
    cancel()
    effect.value = name
    timer = setTimeout(cancel, lengths[name] ?? 1400)
  }
  function pat(eggs: boolean) {
    const now = performance.now()
    count = eggs && now - touchAt < 650 ? count + 1 : 1
    touchAt = now
    if (eggs && count >= 3 && (!lastTrick || now - lastTrick > 3500)) {
      lastTrick = now
      count = 0
      play('trick')
    } else if (effect.value !== 'trick') play('pet')
  }
  onBeforeUnmount(cancel)
  return { effect, play, pat, cancel, resetTouches }
}