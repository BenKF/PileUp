import * as THREE from 'three'
import type { Kind } from './catalog'
import { courses } from './courses'

export interface Flow { length: number; speed: number; loop: boolean; name: string; point: (d: number, out: THREE.Vector3) => void }
export interface Trip { kind: Kind; color: number; flow: Flow; offset: number }
export interface Parked { kind: Kind; color: number; x: number; z: number; yaw: number }

type Vehicle = readonly [Kind, number]
const taxi: Vehicle = ['taxi', 0xffbf26]
const blue: Vehicle = ['sedan', 0x3b97d5]
const ivory: Vehicle = ['sedan', 0xece0b6]
const red: Vehicle = ['sedan', 0xd74a4e]
const teal: Vehicle = ['sedan', 0x319d8c]
const van: Vehicle = ['van', 0xd4ddcc]
const pickup: Vehicle = ['pickup', 0x376dc5]
const bus: Vehicle = ['bus', 0x2a9c91]
const amberBus: Vehicle = ['bus', 0xf39135]
const tanker: Vehicle = ['tanker', 0xf18b31]
const truck: Vehicle = ['truck', 0x3f75a8]
const tuk: Vehicle = ['tuktuk', 0x40b278]
const tukSea: Vehicle = ['tuktuk', 0x27b9ba]
const tukOrange: Vehicle = ['tuktuk', 0xf18930]
const deux: Vehicle = ['deux', 0x9e344c]
const deuxSky: Vehicle = ['deux', 0x7ab9d1]
const deuxIvory: Vehicle = ['deux', 0xf1dfab]
const sizes: Record<Kind, number> = {
  gt: 5, rs: 5, pickup: 5.3, taxi: 5, sedan: 5, van: 5.7, bus: 10.2, tanker: 12, truck: 10.2, tuktuk: 3.1, deux: 4.1,
}

const v = (x: number, z: number) => new THREE.Vector3(x, 0, z)
const k = .552285

function line(z: number, startX: number, endX: number, speed: number, roadY = 0, name = 'Through lane'): Flow {
  const sign = Math.sign(endX - startX)
  return { length: Math.abs(endX - startX), speed, loop: false, name, point: (d, out) => { out.set(startX + d * sign, roadY, z) } }
}

function track(name: string, path: THREE.CurvePath<THREE.Vector3>, speed: number): Flow {
  const length = path.getLength()
  return { length, speed, name, loop: false, point: (d, out) => { path.getPoint(THREE.MathUtils.clamp(d / length, 0, 1), out) } }
}

function orbit(r: number, speed: number): Flow {
  return { length: Math.PI * 2 * r, speed, loop: true, name: `Ring ${r}`,
    point: (d, out) => { out.set(r * Math.sin(d / r), 0, r * Math.cos(d / r)) } }
}

function freight() {
  const path = new THREE.CurvePath<THREE.Vector3>()
  path.add(new THREE.LineCurve3(v(-86, 32), v(-22, 32)))
  path.add(new THREE.CubicBezierCurve3(v(-22, 32), v(-22 + k * 10.5, 32), v(-11.5, 42.5 - k * 10.5), v(-11.5, 42.5)))
  path.add(new THREE.LineCurve3(v(-11.5, 42.5), v(-11.5, 206)))
  return track('Freight turn', path, 8.4)
}

function market(reverse: boolean) {
  const path = new THREE.CurvePath<THREE.Vector3>()
  const addLine = (ax: number, az: number, bx: number, bz: number) => path.add(new THREE.LineCurve3(v(ax, az), v(bx, bz)))
  const curve = (a: [number, number], b: [number, number], c: [number, number], d: [number, number]) =>
    path.add(new THREE.CubicBezierCurve3(v(...a), v(...b), v(...c), v(...d)))
  if (reverse) {
    addLine(84, 4, 8, 4)
    curve([8, 4], [8 - k * 10, 4], [-2, 14 - k * 10], [-2, 14])
    addLine(-2, 14, -2, 21)
    curve([-2, 21], [-2, 21 + k * 6], [-8 + k * 6, 27], [-8, 27])
    addLine(-8, 27, -84, 27)
  } else {
    addLine(-84, 31, -8, 31)
    curve([-8, 31], [-8 + k * 10, 31], [2, 21 + k * 10], [2, 21])
    addLine(2, 21, 2, 14)
    curve([2, 14], [2, 14 - k * 6], [8 - k * 6, 8], [8, 8])
    addLine(8, 8, 84, 8)
  }
  return track(reverse ? 'Westbound market turn' : 'Eastbound market turn', path, reverse ? 7.4 : 8.3)
}

export function traffic(index: number): { trips: Trip[]; parked: Parked[] } {
  const trips: Trip[] = []
  const { half, startZ } = courses[index]
  function platoons(flow: Flow, packs: Vehicle[][], phase: number) {
    const inside = flow.loop ? 1.6 : 2.25
    const consumed = packs.reduce((n, pack) => n + pack.reduce((s, [kind]) => s + sizes[kind], 0) + (pack.length - 1) * inside, 0)
    const gap = (flow.length - consumed) / packs.length
    let d = phase
    for (const pack of packs) {
      for (const [kind, color] of pack) {
        trips.push({ kind, color, flow, offset: THREE.MathUtils.euclideanModulo(d + sizes[kind] / 2, flow.length) })
        d += sizes[kind] + inside
      }
      d += gap - inside
    }
  }
  const cross = (z: number, direction: number, speed: number, packs: Vehicle[][], phase: number, roadY = 0) =>
    platoons(line(z, direction * -88, direction * 88, speed, roadY), packs, phase)
  if (index === 0) {
    cross(21.95, 1, 10.1, [[taxi, taxi, red], [taxi, blue, taxi], [taxi, ivory, taxi]], 11)
    cross(18.05, -1, 12.0, [[teal, taxi, taxi], [taxi, van, taxi], [taxi, taxi, blue]], 30)
    for (const [i, z] of [-8.5, -12.2, -15.8, -19.5].entries()) {
      cross(z, i < 2 ? 1 : -1, [10.8, 13.9, 9.5, 15.4][i],
        [[i % 2 ? amberBus : bus, taxi, blue], [truck, ivory, i % 2 ? bus : tanker], [teal, taxi, van]], 8 + i * 13)
    }
  } else if (index === 1) {
    for (const [i, z] of [8, 4, 0, -4, -8].entries()) {
      cross(z, i < 3 ? 1 : -1, [8.8, 11.8, 14.7, 12.4, 9.6][i],
        [[i % 2 ? van : tanker, i % 2 ? truck : van, pickup], [truck, i === 2 ? truck : tanker, van], [i === 3 ? tanker : teal, pickup, truck]], i * 12 + 7)
    }
    platoons(freight(), [[van, pickup, truck], [truck, van], [pickup, van, truck]], 36)
  } else if (index === 2) {
    for (const [i, z] of [4, 0, -4].entries()) {
      cross(z, i < 2 ? 1 : -1, [14.1, 17.8, 15.9][i], [[bus, taxi, tanker], [truck, blue, van], [amberBus, teal]], 13 + i * 13, 5.4)
    }
    for (const [i, z] of [-15.5, -19.2, -22.8, -26.5].entries()) {
      cross(z, i < 2 ? 1 : -1, [8.9, 11.4, 10.7, 12.9][i], [[taxi, blue, taxi], [van, taxi, bus], [i % 2 ? red : truck, taxi]], 17 + i * 14)
    }
  } else if (index === 3) {
    platoons(market(false), [[tuk, tukOrange, taxi, tukSea], [tukSea, teal, tuk], [tukOrange, taxi, tuk, tukSea]], 12)
    platoons(market(true), [[tukSea, tuk, ivory, tukOrange], [tuk, taxi, tukSea], [tukSea, tukOrange, blue, tuk]], 27)
    for (const [i, z] of [-15, -19, -23].entries()) {
      cross(z, i === 2 ? -1 : 1, [10, 11.8, 9.1][i], [[tuk, amberBus, van], [tukSea, tukOrange, tanker], [bus, taxi, tuk]], 10 + i * 17)
    }
  } else {
    platoons(orbit(12.4, 7.4), [[deux, deuxSky, taxi, deuxIvory], [deuxIvory, deux, blue, deuxSky]], 8)
    platoons(orbit(17.5, 9), [[deuxSky, taxi, tanker, deux], [deuxIvory, deux, van, deuxIvory], [deux, taxi, bus, deuxSky]], 16)
    platoons(orbit(22.5, 12), [[deuxIvory, taxi, bus, deux, deuxSky], [truck, deuxSky, taxi, deuxIvory, deux], [bus, deuxSky, tanker, taxi, deuxIvory]], 25)
  }
  const local: Vehicle[][] = [[taxi, blue, taxi], [pickup, van, truck], [taxi, red, teal], [tuk, tukOrange, tukSea], [deux, deuxIvory, deuxSky]]
  const parked = local[index].map(([kind, color], i): Parked => ({
    kind, color, x: index === 1 && i === 1 ? 12.9 : (i % 2 ? -1 : 1) * (half - (kind === 'truck' ? 1.75 : 1.25)),
    z: startZ - (index === 1 && i === 1 ? 34 : [10, 15.5, 23][i]), yaw: i === 1 ? Math.PI : 0,
  }))
  if (index === 1) parked.push(
    { kind: 'van', color: 0xffdfaa, x: 8.3, z: 17.95, yaw: 0 },
    { kind: 'sedan', color: 0xc76b4f, x: 8.3, z: 12.15, yaw: 0 },
  )
  return { trips, parked }
}

const before = new THREE.Vector3()
const after = new THREE.Vector3()

export function sample(trip: Trip, t: number, at: THREE.Vector3, velocity: THREE.Vector3, braking = 0): number {
  const f = trip.flow
  const stop = f.speed / 5.2
  const slowing = Math.min(braking, stop)
  const lost = braking - slowing + slowing * slowing / (2 * stop)
  const d = THREE.MathUtils.euclideanModulo(trip.offset + (t - lost) * f.speed, f.length)
  f.point(d, at)
  f.point(Math.max(0, d - .04), before)
  f.point(Math.min(f.length, d + .04), after)
  velocity.subVectors(after, before).normalize().multiplyScalar(f.speed)
  const yaw = Math.atan2(-velocity.x, -velocity.z)
  if (braking > 0) velocity.multiplyScalar(1 - slowing / stop)
  return yaw
}
