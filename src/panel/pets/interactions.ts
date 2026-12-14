import { ref, onBeforeUnmount } from 'vue'
const lengths: Record<string, number> = {
  arrive: 820,
  finish: 1000,
  deliver: 2300,
  level: 1500,
  grow: 3000,
  pet: 1250,
  cheer: 1350,
  trick: 1850,
  party: 1450,
  catch: 1260,
  stretch: 1900,
  greet: 1900,
}
export function useReactions() {
  const effect = ref('')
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
  function play(name: string) {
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
