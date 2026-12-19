export enum Control { Left = 1, Right = 2, Boost = 4, Blast = 8 }

export type Phase = 'ready' | 'drive' | 'crash' | 'results'

export interface Hud {
  phase: Phase
  paused: boolean
  replay: boolean
  scouting: boolean
  junction: number
  car: number
  score: number
  vehicleDamage: number
  propertyDamage: number
  bonus: number
  vehicles: number
  explosions: number
  chain: number
  bestChain: number
  multiplier: number
  speed: number
  boost: number
  charge: number
  blasted: boolean
  left: number
  message: string
  flash: number
  player: { x: number; y: number } | null
  popups: { id: number; x: number; y: number; text: string; life: number }[]
}
