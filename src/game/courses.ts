export interface Band { z: number; half: number; side: 'both' | 'left' | 'right'; name: string; deck?: number }
export interface Ramp { x: number; near: number; far: number; width: number; rise: number; reach?: number }
export type Prize = 'cash' | 'nitro' | 'blast' | 'double'
export const prizeColors: Record<Prize, number> = { cash: 0xffd122, nitro: 0x3ae7ff, blast: 0xff7948, double: 0xff66d4 }
export interface Pickup { kind: Prize; x: number; z: number; air?: number }
export interface Course { startX: number; startZ: number; half: number; bands: Band[]; ramps: Ramp[]; pickups: Pickup[] }

const band = (z: number, half: number, name: string, side: Band['side'] = 'both', deck?: number): Band => ({ z, half, name, side, deck })
const jump = (x: number, near: number, far: number, rise: number, width = 4, reach?: number): Ramp => ({ x, near, far, rise, width, reach })
const p = (kind: Prize, x: number, z: number, air?: number): Pickup => ({ kind, x, z, air })

export const courses: Course[] = [
  { startX: 1.8, startZ: 166, half: 9,
    bands: [band(20, 4.4, 'Taxi crossing'), band(-14, 8, 'Express avenue')],
    ramps: [jump(-3.6, 41, 33, 2.6, 4, 43)],
    pickups: [p('cash', -3.6, 142), p('nitro', 5, 142), p('cash', 1.8, 106), p('nitro', -5, 91), p('blast', 4.8, 48), p('double', -3.6, 24, 5)] },
  { startX: -4.25, startZ: 184, half: 14.4,
    bands: [band(32, 4.4, 'Freight turn', 'left'), band(0, 10.2, 'Tanker convoy')],
    ramps: [jump(-7.45, 138, 131, 1.75), jump(8.3, 36, 28, 2.4, 4.5, 32.5)],
    pickups: [p('nitro', -7.45, 162), p('cash', 1, 162), p('cash', -7.45, 123, 3.6), p('cash', 7, 106), p('blast', -7.45, 68), p('nitro', 8.3, 62), p('double', 8.3, 19, 4.6)] },
  { startX: -1.8, startZ: 172, half: 10.8,
    bands: [band(0, 6.4, 'Skyway', 'both', 5.4), band(-21, 8, 'Shibuya crossing')],
    ramps: [jump(-4.8, 112, 104, 2), jump(2.1, 27, 12, 5.4, 5.1, 17.5)],
    pickups: [p('cash', -4.8, 148), p('nitro', 5.4, 148), p('cash', -4.8, 95, 4.1), p('nitro', 1.8, 65), p('blast', -4.9, 31), p('double', 2.1, 6, 7.0)] },
  { startX: 0, startZ: 162, half: 8.6,
    bands: [band(29, 4.6, 'Tuk-tuk turn', 'left'), band(6, 4.6, 'Market lane', 'right'), band(-19, 6.7, 'River road')],
    ramps: [jump(3.8, 51, 43, 2.2, 4, 49)],
    pickups: [p('nitro', -4, 140), p('cash', 3.8, 140), p('cash', 3.8, 112), p('cash', -4, 78), p('blast', -4, 56), p('double', 3.8, 34, 4.55)] },
  { startX: 3.6, startZ: 185, half: 12,
    bands: [band(0, 26, 'Outer ring'), band(0, 20, 'Middle ring'), band(0, 15, 'Inner ring')],
    ramps: [jump(-5.3, 45, 37, 2.3)],
    pickups: [p('cash', -3, 163), p('nitro', 6.2, 163), p('cash', -6, 123), p('cash', 6.2, 105), p('nitro', -6, 74), p('blast', 6.2, 61), p('double', -5.3, 28, 4.8)] },
]

export const cruise = (cap: number) => cap * .86

export function arrival(course: Course, band: Band, stats: { cap: number; acceleration: number }) {
  const speed = cruise(stats.cap)
  return (course.startZ - band.z - band.half) / speed + speed / (2 * stats.acceleration)
}

export function pavements(index: number): { x0: number; x1: number; z0: number; z1: number }[] {
  const course = courses[index]
  const rects: ReturnType<typeof pavements> = []
  for (const side of ['left', 'right'] as const) {
    const openings = index === 4 ? [[-27.6, 27.6]] : course.bands
      .filter(b => b.deck === undefined && (b.side === 'both' || b.side === side))
      .map(b => [b.z - b.half, b.z + b.half]).sort((a, b) => a[0] - b[0])
    let z0 = index === 1 ? -11 : -94
    const x0 = side === 'left' ? -105 : course.half
    const x1 = side === 'left' ? -course.half : 105
    for (const [a, b] of [...openings, [course.startZ + 24, course.startZ + 24]]) {
      if (a > z0) rects.push({ x0, x1, z0, z1: a })
      z0 = Math.max(z0, b)
    }
  }
  return rects
}
