export enum Control { Left = 1, Right = 2, Boost = 4, Blast = 8, Brake = 16 }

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
  braking: boolean
  boosting: boolean
  pickups: number
  bigBlast: boolean
  doubleActive: boolean
  jumps: number
  zone: number
  offset: number
  arrival: number
  meters: number
  heroX: number
  heroZ: number
  collected: number[]
  radar: { x: number; z: number; angle: number; length: number; width: number; heavy: boolean; elevated: boolean }[]
  aim: { left: number; top: number; width: number; height: number } | null
  charge: number
  blasted: boolean
  left: number
  message: string
  flash: number
  player: { x: number; y: number } | null
  popups: { id: number; x: number; y: number; text: string; life: number }[]
}
