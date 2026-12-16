// Each actor has one WebP. Its first 108 cells have exactly the same layout.
// Timings are in ms. A long exposure is a deliberate hold, not a duplicate cel.
export const CELL_W = 192, CELL_H = 208, COLUMNS = 12, SOLE = 197
export const clips = {
  idle:    { start: 0,  ms: [1160,140,85,85,85,450,155,830] },
  right:   { start: 8,  count: 12 },
  left:    { start: 20, count: 12 },
  wave:    { start: 32, ms: [80,80,85,120,120,175,110,100] },
  jump:    { start: 40, ms: [75,75,90,65,70,70,70,90,70,100,120,165] },
  failed:  { start: 52, ms: [90,100,125,110,130,400,185,150,150,230] },
  waiting: { start: 62, ms: [470,120,125,140,210,130,140,300] },
  typing:  { start: 70, ms: [66,67,71,70,66,68,67,67,72,70,69,67] },
  review:  { start: 82, ms: [115,135,115,120,145,130,105,120,160,165] },
  gaze:    { start: 92, count: 16 },
  // Only DeepSeek has a tenth row. The bowl and both hands are in the artwork.
  rice:    { start: 108, ms: [165,165,150,110,145,280,350,160,310,390,325,200] },
}
for (const clip of Object.values(clips)) {
  if (clip.ms) {
    clip.count = clip.ms.length
    clip.duration = clip.ms.reduce((sum, t) => sum + t, 0)
  }
}

export function exposure(name, seconds, once = false) {
  const c = clips[name]
  let ms = Math.max(0, seconds * 1000)
  if (!once) ms %= c.duration
  for (let i = 0; i < c.count - 1; i++) {
    if (ms < c.ms[i]) return i
    ms -= c.ms[i]
  }
  return c.count - 1
}

export function frame(name, index) {
  const cell = clips[name].start + index
  return { name, index, cell, sx: (cell % COLUMNS) * CELL_W, sy: Math.floor(cell / COLUMNS) * CELL_H }
}

// A change of posture gets its own half-second, never a delay per cel.
// Use one full drawing at a time: overlaying two faces doubles the outlines.
export const poseSeconds = .5
export function transitionFrame(id, from, to, fraction) {
  const blink = id === 'gpt' ? 4 : 3
  if (fraction < .12) return frame(from.name, from.index)
  if (fraction < .28) {
    if (from.name === 'typing') return frame('typing',4)
    if (from.name === 'review') return frame('review',8)
    if (from.name === 'rice' || from.name === 'waiting') return frame('waiting',7)
    return frame('idle',0)
  }
  // Gather the hands and look down at the bowl. When returning from a
  // reaction, lower the hands without replaying the preparatory blink.
  if (to === 'rice') {
    if (fraction < .44) return frame('idle',1)
    if (fraction < .62) return frame('waiting',7)
    if (fraction < .82) return frame('gaze',8)
    return frame('waiting',0)
  }
  if (from.name === 'wave' || from.name === 'jump') {
    if (fraction < .48) return frame('idle',6)
    if (fraction < .66) return frame('idle',1)
    if (fraction < .86) return frame('idle',7)
    return frame(to === 'idle' ? 'idle' : 'waiting',0)
  }
  if (fraction < .42) return frame('idle',blink-1)
  if (fraction < .58) return frame('idle',blink)
  if (fraction < .72) return frame('idle',blink+1)
  if (fraction < .86) return frame('idle',id === 'gpt' ? 7 : 5)
  if (to === 'waiting') return frame('waiting',0)
  if (to === 'review' || to === 'typing') return frame('idle',6)
  return frame('idle',0)
}

// Exposure matching is confined to the actor layer. A side view shows less
// white fabric. In each direction, indices 1/4/7/10 are the new in-betweens.
// Fit the two sets of midtones separately, preserving the eye highlights.
const runLight = {
  deepseek: {
    right: ['contrast(.915) brightness(1.058) saturate(1.01)', 'contrast(.865) brightness(1.113) saturate(.965)'],
    left:  ['contrast(.915) brightness(1.058) saturate(1.01)', 'contrast(.855) brightness(1.123) saturate(.965)'],
  },
  gpt: {
    right: ['brightness(.981) saturate(1.01)', 'brightness(.997) saturate(1.026)'],
    left:  ['none', 'brightness(1.014) saturate(1.02)'],
  },
  gemini: {
    right: ['brightness(1.035) saturate(.967)', 'brightness(1.06) saturate(.93)'],
    left:  ['brightness(1.058) saturate(.90)', 'brightness(1.078) saturate(.91)'],
  },
}

// Sparse corrections for outliers in the other clips. All cell indices
// here are zero-based within the named clip, independent of playback speed.
export function lighting({id,name,index}) {
  if (name === 'right' || name === 'left') {
    return runLight[id][name][index % 3 === 1 ? 1 : 0]
  }
  if (id === 'gemini') {
    if (name === 'idle' && (index === 1 || index === 6)) return 'brightness(1.04) saturate(.90)'
    if (name === 'wave' && (index === 0 || index === 3 || index === 5 || index === 7)) return 'brightness(1.04) saturate(.95)'
    if (name === 'review' && index % 3 === 0) return 'brightness(1.022) saturate(.936)'
    if (name === 'gaze') return 'brightness(1.009) saturate(.953)'
  }
  if (id === 'gpt' && name === 'waiting' && index !== 1 && index !== 5) {
    return 'brightness(1.048) saturate(.965)'
  }
  if (id === 'deepseek') {
    if (name === 'rice') return 'contrast(.93) brightness(1.05) saturate(1.01)'
    if (name === 'idle' && (index === 1 || index === 6)) return 'brightness(1.024) saturate(.956)'
  }
  return 'none'
}

// Hand positions relative to the planted feet in 192 x 208 source cells.
// Desk items remain at desk height. Small tools move with the working wrist.
const hands = {
  deepseek: { typing: [16,57], review: [20,55], waiting: [9,71], idle: [32,55] },
  gpt:      { typing: [11,62], review: [9,57],  waiting: [8,67], idle: [8,60] },
  gemini:   { typing: [17,62], review: [12,59], waiting: [8,70], idle: [17,76] },
}
// Left/right knuckle heights measured from the sole for each typing drawing.
// These are screen sides, independent of which side of the desk is occupied.
const wrists = {
  deepseek: [[72,57],[57,72],[72,57],[57,72],[72,57],[57,72],[49,66],[50,66],[61,61],[63,55],[66,50],[62,62]],
  gpt:      [[58,58],[58,58],[58,58],[58,58],[58,58],[58,58],[58,77],[57,76],[70,70],[71,61],[75,56],[70,70]],
  gemini:   [[48,74],[64,56],[74,48],[74,48],[48,74],[64,56],[60,80],[59,74],[73,73],[75,65],[80,59],[74,74]],
}
export function keySide({id,index,name}) {
  if (name !== 'typing') return -1 // Keys are fading out for another activity.
  const [left,right] = wrists[id][index]
  return left === right ? (index % 2 ? 1 : -1) : left < right ? -1 : 1
}
export function handAnchor(p, kind) {
  const { name, index, id, unit } = p.cel
  const dir = p.panelSide
  const [side, height] = hands[id][name] || hands[id].idle
  if (kind === 'keys') return [p.x, p.y - (id === 'deepseek' ? 45 : 47) * unit]
  if (kind === 'book') return [p.x, p.y - 49 * unit]
  if (kind === 'board') return [p.x + 19 * unit, p.y - 49 * unit]
  const wrist = name === 'typing' ? wrists[id][index][dir > 0 ? 1 : 0] : height
  const drift = name === 'review' ? Math.sin(index * .63) * 2 : 0
  return [p.x + dir * (side + 3) * unit, p.y - (wrist - 5 + drift) * unit]
}
