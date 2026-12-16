export interface StudioInput {
  index: number
  instance: string
  step: string
  pose: string
  work: boolean
  alert: boolean
  done: boolean
  tool: import('../../../shared/activity').Job
  observed: boolean
  ratio: number
  visible: boolean
  animate: boolean
  interactive: boolean
  easterEggs: boolean
  ambient: boolean
  dark: boolean
}
export type StudioCue = 'pet'|'wave'|'cheer'|'greet'|'catch'
export interface Studio {
  update(input: StudioInput): void
  cue(name: StudioCue): void
  hits(x: number, y: number): boolean
  aim(x: number, y: number): void
  leave(): void
  stop(): void
  resize(): void
}
export function startOffice(canvas: HTMLCanvasElement, status: (value:'ready'|'error')=>void): Studio
