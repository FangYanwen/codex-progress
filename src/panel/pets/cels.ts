// Authored cel exposures in 60 Hz ticks. Compositor animations use elapsed
// time, not the count of host frames. No RAF or timers per sprite.
const frames = [
  'rest',
  'left',
  'both',
  'right',
  'think',
  'inspect',
  'worried',
  'asleep',
  'content',
  'wave',
  'leap',
  'present',
] as const
type Cel = (typeof frames)[number]
type Exposure = [Cel, number]
type Cycle = Exposure[]
const resting: Cycle = [
  ['rest', 140],
  ['content', 14],
  ['rest', 84],
  ['think', 44],
  ['rest', 82],
]
const typing: Cycle = [
  ['left', 11],
  ['both', 6],
  ['left', 5],
  ['both', 6],
  ['left', 8],
  ['inspect', 12],
  ['both', 6],
  ['left', 7],
  ['both', 6],
  ['left', 9],
  ['right', 16],
  ['rest', 22],
  ['right', 8],
  ['left', 7],
  ['both', 5],
  ['left', 5],
  ['both', 6],
  ['inspect', 20],
  ['both', 6],
]
const studying: Cycle = [
  ['inspect', 66],
  ['both', 13],
  ['left', 16],
  ['think', 52],
  ['rest', 19],
  ['right', 11],
  ['both', 13],
]
const craft: Cycle = [
  ['left', 12],
  ['right', 13],
  ['left', 4],
  ['both', 8],
  ['left', 8],
  ['right', 14],
  ['left', 4],
  ['both', 9],
  ['inspect', 35],
  ['both', 7],
]
const painting: Cycle = [
  ['inspect', 24],
  ['both', 19],
  ['left', 15],
  ['right', 23],
  ['left', 14],
  ['both', 15],
  ['think', 36],
  ['rest', 15],
  ['left', 12],
]
const present: Cycle = [
  ['rest', 48],
  ['present', 83],
  ['wave', 30],
  ['rest', 70],
  ['content', 17],
]
const loops: Record<string, Cycle> = {
  portrait: [
    ['rest', 62],
    ['wave', 52],
    ['present', 29],
    ['rest', 83],
    ['content', 24],
    ['rest', 79],
  ],
  idle: resting,
  work: typing,
  code: typing,
  data: typing,
  build: craft,
  design: painting,
  debug: craft,
  api: craft,
  inspect: studying,
  test: studying,
  write: studying,
  publish: present,
  complete: present,
  sleep: [['asleep', 120]],
  interrupted: [
    ['asleep', 97],
    ['think', 53],
  ],
  wait: [
    ['think', 84],
    ['rest', 25],
    ['content', 21],
    ['think', 60],
  ],
  offline: [
    ['worried', 77],
    ['think', 64],
  ],
  blocked: [
    ['worried', 85],
    ['think', 63],
    ['inspect', 26],
  ],
  failed: [
    ['worried', 96],
    ['inspect', 36],
  ],
}
const joy: Cycle = [
  ['inspect', 6],
  ['wave', 7],
  ['leap', 21],
  ['content', 8],
  ['wave', 18],
  ['present', 13],
  ['rest', 5],
]
const bursts: Record<string, Cycle> = {
  cheer: joy,
  party: joy,
  level: joy,
  grow: joy,
  greet: [
    ['wave', 18],
    ['present', 38],
    ['content', 14],
    ['wave', 18],
    ['present', 25],
  ],
  arrive: [
    ['leap', 15],
    ['inspect', 5],
    ['wave', 19],
    ['rest', 8],
  ],
  pet: [
    ['rest', 6],
    ['content', 30],
    ['wave', 17],
    ['content', 15],
    ['rest', 5],
  ],
  finish: [
    ['inspect', 9],
    ['right', 7],
    ['present', 28],
    ['content', 11],
  ],
  deliver: [
    ['inspect', 7],
    ['right', 6],
    ['present', 36],
    ['wave', 12],
    ['leap', 18],
    ['content', 10],
    ['present', 46],
  ],
  trick: [
    ['think', 15],
    ['inspect', 10],
    ['present', 18],
    ['leap', 18],
    ['worried', 18],
    ['content', 25],
  ],
  catch: [
    ['think', 9],
    ['left', 6],
    ['leap', 14],
    ['present', 23],
    ['content', 18],
  ],
  stretch: [
    ['asleep', 25],
    ['content', 15],
    ['leap', 25],
    ['wave', 20],
    ['rest', 24],
  ],
}
const representative: Record<string, Cel> = {
  portrait: 'wave',
  idle: 'rest',
  blocked: 'worried',
  failed: 'worried',
  interrupted: 'asleep',
  offline: 'worried',
  wait: 'think',
  sleep: 'asleep',
  complete: 'present',
  publish: 'present',
  inspect: 'inspect',
  test: 'inspect',
  design: 'right',
  code: 'left',
  debug: 'both',
  cheer: 'wave',
  pet: 'content',
  grow: 'leap',
  level: 'leap',
  trick: 'leap',
  deliver: 'present',
  finish: 'present',
  party: 'wave',
  catch: 'present',
  greet: 'present',
}
export const isBurst = (motion: string) => !!bursts[motion]
// Raise the wrist before each key or tool stroke. Only the illustrated cels
// step. The tool and impact tracks interpolate continuously in the browser.
function cue(motion: string, cel: Cel) {
  const down = cel === 'both' || cel === 'inspect'
  const back = cel === 'right' || cel === 'rest'
  const rotation =
    motion === 'build' || motion === 'debug'
      ? down
        ? 33
        : back
          ? -28
          : -5
      : motion === 'design' || motion === 'write'
        ? down
          ? 12
          : back
            ? -17
            : -4
        : motion === 'inspect' || motion === 'test'
          ? down
            ? -4
            : back
              ? 12
              : 3
          : motion === 'api'
            ? down
              ? -7
              : 5
            : 0
  const travel = motion === 'code' || motion === 'work' || motion === 'data' ? 0 : down ? 1 : back ? -3 : -1
  const dx = motion === 'design' ? (down ? 6 : back ? -3 : 2) : motion === 'inspect' ? (down ? -3 : 5) : 0
  return {
    transform: 'translate(' + dx + 'px,' + travel + 'px) rotate(' + rotation + 'deg)',
    easing: 'cubic-bezier(.28,.1,.27,1)',
  }
}
// Follow-through between redraws. Short strikes land fast then release more
// slowly, while the keyboard and shadow stay planted on the desktop.
function follow(motion: string, cel: Cel) {
  const strike = motion === 'debug' || motion === 'build'
  const tap = motion === 'code' || motion === 'work' || motion === 'data' || motion === 'api'
  const draw = motion === 'write' || motion === 'design'
  const focus = motion === 'inspect' || motion === 'test'
  const hit = cel === 'both',
    lift = cel === 'right',
    reach = cel === 'inspect',
    rest = cel === 'rest'
  const x = strike
    ? hit
      ? 2.2
      : lift
        ? -2.1
        : reach
          ? 0.6
          : 0
    : draw
      ? lift
        ? -1.2
        : hit
          ? 1.5
          : reach
            ? 0.5
            : 0
      : tap
        ? hit
          ? 0.52
          : lift
            ? -0.72
            : 0
        : focus
          ? reach
            ? 1.1
            : rest
              ? -1
              : 0
          : 0
  const y = strike
    ? hit
      ? 1.1
      : lift
        ? -1.6
        : 0
    : tap
      ? hit
        ? 0.7
        : lift
          ? -0.9
          : reach
            ? 0.28
            : -0.2
      : draw || focus
        ? reach
          ? 0.8
          : rest
            ? -0.5
            : 0
        : 0
  return {
    transform: 'translate3d(' + x + '%,' + y + '%,0)',
    easing: hit ? 'cubic-bezier(.22,.79,.31,1)' : 'ease-in-out',
  }
}
export function exposure(motion: string) {
  const seq = bursts[motion] ?? loops[motion] ?? resting
  const ticks = seq.reduce((n, part) => n + part[1], 0)
  let time = 0
  const positions = seq.map(([cel, duration]) => {
    const offset = time / ticks
    time += duration
    const n = frames.indexOf(cel)
    return {
      transform: 'translate3d(' + -25 * (n % 4) + '%,' + (-100 * Math.floor(n / 4)) / 3 + '%,0)',
      easing: 'steps(1,end)',
      offset,
    }
  })
  const travel = seq.map(([cel], i) => ({ ...follow(motion, cel), offset: positions[i].offset }))
  travel.push({ ...travel[0], offset: 1 })
  const tool = seq.map(([cel], i) => ({ ...cue(motion, cel), offset: positions[i].offset }))
  tool.push({ ...tool[0], offset: 1 })
  const impact = seq.map(([cel], i) => ({ opacity: cel === 'both' ? 1 : 0, offset: positions[i].offset }))
  impact.push({ ...impact[0], offset: 1 })
  positions.push({ ...positions[positions.length - 1], offset: 1 })
  return { positions, tool, impact, travel, duration: (1000 * ticks) / 60, loop: !isBurst(motion) }
}
export function staticFrame(motion: string) {
  const i = frames.indexOf(representative[motion] ?? 'left')
  return 'translate3d(' + -25 * (i % 4) + '%,' + (-100 * Math.floor(i / 4)) / 3 + '%,0)'
}
