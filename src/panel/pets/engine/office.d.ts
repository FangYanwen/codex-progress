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
  ambient: boolean
  dark: boolean
}
export type StudioCue = 'turn'|'pet'|'trick'|'cheer'|'greet'|'catch'
export interface Studio {
  update(input: StudioInput): void
  cue(name: StudioCue): void
  hits(x: number, y: number): boolean
  stop(): void
  resize(): void
}
export function startOffice(canvas: HTMLCanvasElement, status: (value:'ready'|'error')=>void): Studio
