import * as THREE from 'three'
import { Boxes, letters } from './art'
import { ramVan, type Kind } from './catalog'
import { Voxels } from './voxels'

export interface VehicleModel {
  root: THREE.Group
  shell: Voxels
  wheels: THREE.Mesh[]
  width: number
  length: number
  height: number
}

const rubber = 0x18212d, ink = 0x141c2b, trim = 0x354357
const chrome = 0xc4d4de, white = 0xffecc9, glass = 0x254d68, sky = 0x537e98
const red = 0xf82f1e, hot = 0xffa04c

function tone(c: number, factor: number, lift = 0) {
  const scale = (v: number) => Math.min(255, Math.round(v * factor + lift))
  return scale(c >> 16) << 16 | scale((c >> 8) & 255) << 8 | scale(c & 255)
}

function coupe(c: number, sport: boolean) {
  const v = new Voxels(24, 16, 52, .095)
  const dark = tone(c, .68), vivid = tone(c, .96, 13), accent = sport ? 0x202335 : white
  v.box(3, 2, 2, 18, 3, 48, ink)
    .box(2, 4, 2, 20, 4, 48, dark)
    .box(1, 6, 3, 22, 3, 46, c)
    .box(3, 5, 0, 18, 4, 5, c)
    .box(3, 4, 47, 18, 5, 5, c)
    .box(2, 5, 48, 20, 3, 3, c)
    .box(2, 5, 1, 20, 3, 3, c)
    .box(4, 3, 0, 16, 2, 5, trim)
    .box(4, 3, 48, 16, 2, 3, ink)
    .box(3, 8, 3, 18, 1, 46, vivid)
  for (const x of [1, 19]) {
    v.box(x, 8, 5, 4, 1, 14, c).box(x, 8, 34, 4, 1, 13, c)
      .box(x + 1, 9, 7, 2, 1, 10, vivid).box(x + 1, 9, 36, 2, 1, 9, vivid)
      .box(x, 4, 17, 4, 2, 18, dark).box(x, 4, 18, 3, 1, 16, trim)
  }
  for (const axle of [11, 39]) {
    for (let z = axle - 5; z <= axle + 5; z++) {
      const arc = Math.abs(z - axle)
      const h = arc < 3 ? 9 : arc === 3 ? 8 : arc === 4 ? 7 : 4
      v.box(0, 0, z, 6, h, 1, 0).box(18, 0, z, 6, h, 1, 0)
      if (arc <= 4) v.box(1, h, z, 1, 1, 1, vivid).box(22, h, z, 1, 1, 1, vivid)
    }
  }
  v.box(5, 9, 5, 14, 1, 12, c).box(6, 9, 37, 12, 1, 11, c)
  for (const x of [8, 13]) {
    v.box(x, 9, 2, 3, 1, 17, accent)
      .box(x, 9, 37, 3, 1, 13, accent)
      .box(x, 8, 50, 3, 1, 2, accent)
      .box(x, 5, 51, 3, 1, 1, accent)
  }
  v.box(7, 9, 17, 10, 1, 2, trim)
    .box(8, 9, 15, 8, 1, 2, dark)
  for (let z = 15; z <= 38; z++) {
    const offset = z < 22 ? 22 - z : z > 31 ? z - 31 : 0
    const top = (sport ? 14 : 15) - Math.floor(offset * .78)
    const shoulder = offset > 3 ? 4 : 5
    v.box(shoulder, 10, z, 24 - shoulder * 2, top - 9, 1, glass)
    if (top < 10) continue
    v.box(shoulder, top, z, 1, 1, 1, ink).box(23 - shoulder, top, z, 1, 1, 1, ink)
    if (z <= 19 || z >= 34) {
      const x = 6 + ((z - 15) % 9)
      v.box(x, top, z, 2, 1, 1, z % 3 === 0 ? 0x83a7ba : sky)
        .box(17 - ((z - 15) % 6), top, z, 1, 1, 1, 0x41677f)
    }
    if (z >= 20 && z <= 33) {
      v.box(shoulder, top, z, 24 - shoulder * 2, 1, 1, c)
      for (const x of [8, 13]) v.box(x, top, z, 3, 1, 1, accent)
    }
    for (const x of [shoulder, 23 - shoulder]) {
      if (z === 17 || z === 27 || z === 34) v.box(x, 9, z, 1, top - 8, 1, c)
      else if (z > 18 && z < 33 && top > 11) v.box(x, 11 + (z % 3 === 0 ? 1 : 0), z, 1, 1, 1, sky)
    }
  }
  for (const x of [0, 22]) v.box(x, 9, 18, 2, 1, 3, trim).box(x, 10, 18, 2, 1, 2, c)
  for (const x of [2, 21]) v.box(x, 7, 26, 1, 1, 3, dark).box(x, 8, 27, 1, 1, 2, chrome)
  v.box(3, 5, 51, 18, 3, 1, 0x111823)
    .box(4, 8, 49, 16, 1, 2, dark)
    .box(11, 7, 51, 2, 1, 1, chrome)
    .box(4, 6, 0, 16, 2, 1, ink)
    .box(6, 4, 0, 12, 1, 1, 0x444e62)
  for (const side of [4, 15]) {
    for (let i = 0; i < 3; i++) v.box(side + 2 * i, 5, 51, 1, 3, 1, red).box(side + 2 * i, 7, 51, 1, 1, 1, hot)
    v.box(side, 7, 0, 5, 1, 1, white).box(side + 1, 6, 0, 3, 1, 1, 0x9adaf4)
  }
  v.box(4, 3, 50, 16, 2, 2, ink).box(3, 3, 50, 18, 1, 1, trim)
  for (const x of [8, 10, 13, 15]) v.box(x, 2, 49, 1, 2, 2, trim)
  const wingY = sport ? 14 : 12
  for (const x of [5, 17]) v.box(x, 9, 46, 2, wingY - 9, 2, ink).box(x, 9, 47, 1, 2, 1, chrome)
  v.box(2, wingY, 45, 20, 1, sport ? 6 : 5, ink)
    .box(3, wingY + 1, 48, 18, 1, 2, trim).box(9, wingY, sport ? 50 : 49, 6, 1, 1, red)
  for (const x of [2, 21]) v.box(x, wingY, 44, 1, 2, 6, dark)
  return v
}

function roadCar(kind: Kind, c: number) {
  const pickup = kind === 'pickup', taxi = kind === 'taxi'
  const v = pickup ? new Voxels(18, 15, 36, .145) : new Voxels(14, taxi ? 12 : 11, 30, .16)
  const { nx: w, nz: l } = v
  const dark = tone(c, .64)
  v.box(1, 2, 1, w - 2, 3, l - 2, ink).box(1, 4, 0, w - 2, 3, l, c)
    .box(0, 5, 2, w, 2, l - 4, c).box(2, 7, 3, w - 4, 1, l - 6, tone(c, .98, 12))
    .box(2, 3, 0, w - 4, 2, 2, trim).box(2, 3, l - 2, w - 4, 2, 2, dark)
  const tail = pickup ? 23 : l - 6
  for (let z = 8; z < tail; z++) {
    const top = Math.min(pickup ? 12 : 10, 8 + Math.min(z - 8, tail - z - 1))
    v.box(2, 7, z, w - 4, top - 6, 1, glass)
    if (top >= (pickup ? 12 : 10)) v.box(2, top, z, w - 4, 1, 1, c)
    else v.box(3 + z % 4, top, z, 3, 1, 1, sky)
    for (const x of [2, w - 3]) {
      if (z === 9 || z === tail - 3 || z === 16) v.box(x, 7, z, 1, top - 6, 1, dark)
      else if (z > 10 && z < tail - 4) v.box(x, 9, z, 1, 1, 1, sky)
    }
  }
  if (taxi) {
    v.box(4, 11, 15, 6, 1, 3, 0xfff19c).box(3, 11, 15, 1, 1, 3, ink).box(10, 11, 15, 1, 1, 3, ink)
    for (const x of [0, w - 1]) for (let z = 4; z < l - 4; z++) v.box(x, 6 - z % 2, z, 1, 1, 1, 0x242338)
  }
  if (pickup) {
    v.box(3, 6, 24, 12, 3, 11, 0).box(3, 6, 24, 12, 1, 11, trim)
      .box(1, 7, 23, 2, 2, 12, c).box(15, 7, 23, 2, 2, 12, c).box(1, 7, 34, 16, 2, 2, c)
      .box(2, 9, 23, 2, 4, 2, trim).box(14, 9, 23, 2, 4, 2, trim).box(2, 13, 23, 14, 1, 2, chrome)
      .box(2, 3, l - 1, w - 4, 2, 1, chrome).box(3, 4, l - 1, w - 6, 1, 1, trim)
      .box(3, 6, l - 1, w - 6, 2, 1, dark)
    for (const x of [4, 6, 8, 10, 12]) v.box(x, 7, 25, 1, 1, 9, 0x637388)
    for (const x of [1, w - 5]) v.box(x, 7, l - 1, 4, 1, 1, 0xffa33e)
  }
  for (const x of [0, w - 2]) v.box(x, 8, 10, 2, 1, 2, trim)
  for (const x of [1, w - 4]) {
    v.box(x, 6, 0, 3, 1, 1, white).box(x, 5, l - 1, 3, 2, 1, red).box(x, 6, l - 1, 2, 1, 1, hot)
  }
  v.box(5, 5, 0, w - 10, 2, 1, ink).box(w / 2 - 1, 4, l - 1, 2, 1, 1, white)
  arches(v, [7, l - 7], pickup ? 4 : 3, pickup ? 6 : 5)
  return v
}

function arches(v: Voxels, axles: number[], radius: number, top: number) {
  for (const z of axles) for (let i = -radius; i <= radius; i++) {
    const h = top - (Math.abs(i) === radius ? 2 : 0)
    v.box(0, 0, z + i, 4, h, 1, 0).box(v.nx - 4, 0, z + i, 4, h, 1, 0)
  }
}

function rickshaw(c: number) {
  const v = new Voxels(13, 16, 25, .12)
  const shade = tone(c, .71), sun = tone(c, 1, 24)
  v.box(1, 3, 8, 11, 2, 16, shade).box(0, 5, 10, 13, 2, 14, c)
    .box(1, 5, 1, 11, 2, 10, c).box(2, 7, 2, 9, 1, 9, sun)
    .box(2, 6, 0, 9, 1, 3, chrome).box(4, 3, 2, 5, 3, 6, shade)
    .box(3, 6, 2, 7, 2, 6, c).box(4, 8, 3, 5, 1, 4, sun)
    .box(3, 5, 13, 7, 2, 8, 0x303050).box(3, 7, 16, 7, 1, 5, 0xf0ac58)
    .box(2, 7, 20, 9, 3, 2, 0x773f4e).box(2, 9, 19, 9, 1, 3, 0xf1ab55)
    .box(4, 7, 10, 5, 1, 3, 0xddaa6a).box(4, 8, 12, 5, 2, 1, ink)
    .box(0, 13, 7, 13, 1, 18, c).box(1, 14, 8, 11, 1, 16, shade)
    .box(2, 15, 9, 9, 1, 14, c).box(4, 15, 10, 5, 1, 12, sun)
    .box(4, 12, 7, 5, 1, 1, 0xffdc61).box(4, 6, 24, 5, 1, 1, chrome)
  for (const x of [1, 11]) {
    v.box(x, 7, 7, 1, 6, 1, chrome).box(x, 7, 22, 1, 6, 1, chrome)
      .box(x, 7, 10, 1, 1, 3, sun).box(x, 12, 8, 1, 1, 15, 0xffc45b)
      .box(x, 6, 24, 2, 1, 1, 0xf84d38).box(x, 7, 3, 2, 1, 1, white)
  }
  v.box(2, 9, 7, 9, 4, 1, glass).box(3, 10, 7, 3, 1, 1, sky)
    .box(2, 12, 7, 7, 1, 1, 0x8fbdc8).box(5, 3, 2, 3, 2, 6, 0)
  arches(v, [18], 2, 5)
  return v
}

function vintage(c: number) {
  const v = new Voxels(14, 14, 33, .12)
  const dark = tone(c, .68), shine = tone(c, .95, 25), canvas = 0x252931
  v.box(2, 2, 2, 10, 3, 29, ink).box(1, 4, 2, 12, 3, 29, c).box(3, 7, 4, 8, 1, 25, shine)
    .box(3, 3, 0, 8, 1, 3, chrome).box(3, 3, 30, 8, 1, 3, chrome)
    .box(4, 4, 1, 6, 3, 2, trim).box(5, 5, 0, 4, 1, 2, chrome)
  for (let z = 3; z < 32; z++) {
    const rise = Math.min(7, Math.max(0, z - 5), Math.max(0, 31 - z))
    const top = 6 + rise
    v.box(4, 7, z, 6, top - 6, 1, c)
    if (z >= 10 && z <= 27) {
      v.box(3, 8, z, 8, Math.max(0, top - 7), 1, glass)
      if (z < 13 || z > 23) v.box(5, top, z, 3, 1, 1, sky)
      for (const x of [3, 10]) if (z === 11 || z === 18 || z === 24) v.box(x, 8, z, 1, top - 7, 1, c)
    }
    if (z >= 13 && z <= 24) v.box(3, top, z, 8, 1, 1, canvas).box(4, top, z, 6, 1, 1, 0x363c48)
  }
  for (const x of [0, 11]) {
    for (const z of [4, 23]) v.box(x, 5, z, 3, 2, 6, dark).box(x + 1, 7, z + 1, 2, 1, 4, shine)
    v.box(x, 6, 4, 3, 2, 2, chrome).box(x + 1, 8, 4, 1, 1, 1, white).box(x + 1, 7, 3, 1, 2, 1, white)
      .box(x, 5, 30, 2, 2, 2, dark).box(x + 1, 6, 31, 1, 1, 1, 0xff7446)
  }
  v.box(5, 5, 31, 4, 1, 1, 0xebd097)
  arches(v, [7, 26], 2, 6)
  return v
}

function hauler(kind: Kind, c: number, armored: boolean) {
  const tanker = kind === 'tanker', bus = kind === 'bus', van = kind === 'van'
  const v = new Voxels(van ? 13 : 15, van ? 16 : 20, van ? 31 : tanker ? 58 : bus ? 49 : 47, van ? .18 : .205)
  const { nx: w, ny: h, nz: l } = v
  const shade = tone(c, .68)
  const cab = van ? 12 : 14
  const body = bus || van ? 0 : cab + 1
  v.box(1, 2, 1, w - 2, 4, l - 2, ink).box(1, 5, 0, w - 2, 3, l, shade)
    .box(1, 7, 1, w - 2, h - 9, cab, c).box(2, h - 2, 3, w - 4, 1, cab - 2, c)
    .box(2, 8, 0, w - 4, 2, 2, ink).box(2, 4, 0, w - 4, 2, 2, chrome)
    .box(2, 11, 1, w - 4, h - 13, 1, glass).box(3, h - 4, 1, 4, 1, 1, sky)
    .box(Math.floor(w / 2), 11, 1, 1, h - 13, 1, ink)
  for (const x of [1, w - 2]) v.box(x, 11, 4, 1, h - 13, 5, glass).box(x, 12, 4, 1, 1, 4, sky)
  for (const x of [0, w - 2]) v.box(x, 11, 3, 2, 1, 1, trim).box(x, 12, 3, 1, 2, 1, chrome)
  if (tanker) {
    v.box(1, 5, 17, w - 2, 2, l - 18, trim)
    const middle = (w - 1) / 2
    for (let z = 16; z < l - 1; z++) for (let y = 7; y < h; y++) for (let x = 0; x < w; x++) {
      const r = 6.65 - (z <= 18 || z >= l - 4 ? Math.max(19 - z, z - l + 5) * .65 : 0)
      if (Math.hypot(x - middle, y - 12.5) > r) continue
      const seam = z === 22 || z === 37 || z === l - 7
      const silver = y > 15 ? 0xf4f2d8 : y > 10 ? 0xcad5d4 : 0x9ea9ad
      v.box(x, y, z, 1, 1, 1, seam ? 0x8d9da8 : y === 12 ? 0xfc6d27 : y === 13 ? 0xe54a1a : silver)
    }
    for (const z of [24, 40]) v.box(5, 18, z, 5, 1, 4, trim).box(6, 19, z, 3, 1, 3, chrome)
    for (const x of [4, 10]) v.box(x, 7, l - 1, 1, 9, 1, trim)
    for (let y = 8; y < 16; y += 2) v.box(4, y, l - 1, 7, 1, 1, chrome)
  } else {
    const back = bus ? c : van ? c : 0xf3e2c2
    const z0 = body || (bus ? 3 : 8)
    v.box(1, 7, z0, w - 2, h - 8, l - z0 - 1, back)
      .box(2, h - 1, z0 + 2, w - 4, 1, l - z0 - 4, tone(back, 1, 9))
    if (bus) {
      for (const x of [1, w - 2]) {
        v.box(x, 10, 4, 1, 2, l - 6, 0xffe7a4).box(x, 9, 4, 1, 1, l - 6, 0xd75c37)
        for (let z = 4; z < l - 5; z += 5) v.box(x, 13, z, 1, 4, 4, glass).box(x, 16, z, 1, 1, 3, sky)
      }
      v.box(2, 16, 1, w - 4, 2, 1, ink).box(5, 16, 1, 5, 1, 1, 0xffbf40)
        .box(3, 13, l - 2, w - 6, 4, 1, glass).box(4, 16, l - 2, w - 8, 1, 1, sky)
        .box(4, h - 1, 15, w - 8, 1, 11, 0xd9d8ce)
    } else {
      for (const x of [1, w - 2]) {
        v.box(x, 8, z0 + 1, 1, 2, l - z0 - 3, van ? 0xffd267 : c)
        if (!van) for (let z = z0 + 4; z < l - 2; z += 5) v.box(x, 11, z, 1, h - 13, 1, 0xd7c8b2)
        else v.box(x, 11, 9, 1, 3, 4, glass)
      }
      v.box(3, 8, l - 1, w - 6, h - 11, 1, shade)
        .box(Math.floor(w / 2), 9, l - 1, 1, h - 12, 1, trim)
      if (!van) for (let y = 9; y < h - 3; y += 2) v.box(3, y, l - 1, w - 6, 1, 1, 0x818a95)
    }
  }
  for (const x of [2, w - 5]) {
    v.box(x, 7, 0, 3, 1, 1, white).box(x, 6, 0, 1, 1, 1, hot)
      .box(x, 6, l - 1, 3, 2, 1, red).box(x, 7, l - 1, 2, 1, 1, hot)
  }
  if (armored) {
    const metal = 0x8d9eaf, armor = 0x303a4d, gold = 0xf4b836
    for (const x of [1, w - 2]) {
      v.box(x, 8, 5, 1, 2, l - 6, gold).box(x, 7, 8, 1, 1, l - 10, armor)
      for (let z = 15; z < l - 4; z += 4) v.box(x, 11, z, 1, 3, 1, 0x66768e)
    }
    v.box(1, 4, l - 1, w - 2, 2, 1, metal).box(2, 5, l - 1, w - 4, 1, 1, ink)
      .box(2, 7, l - 1, w - 4, 2, 1, gold).box(2, 9, l - 1, w - 4, 6, 1, armor)
      .box(Math.floor(w / 2), 9, l - 1, 1, 6, 1, c)
      .box(2, 6, l - 1, 3, 1, 1, red).box(w - 5, 6, l - 1, 3, 1, 1, red)
      .box(2, 4, 0, w - 4, 2, 1, metal).box(2, 10, 1, w - 4, 1, 1, armor)
    for (const x of [2, 5, 8]) v.box(x, 7, l - 1, 1, 1, 1, ink).box(x + 1, 8, l - 1, 1, 1, 1, ink)
  }
  arches(v, van ? [6, l - 6] : tanker || kind === 'truck' ? [6, l - 12, l - 5] : [6, l - 7], 3, 7)
  return v
}

function wheelGeometry(radius: number, depth: number) {
  const step = radius / 7.5
  const vox = new Voxels(7, 15, 15, step)
  for (let z = 0; z < 15; z++) for (let y = 0; y < 15; y++) {
    const r = Math.hypot(y - 7, z - 7)
    if (r > 7.35) continue
    const tread = (Math.floor((Math.atan2(y - 7, z - 7) + Math.PI) * 6) % 3 === 0)
    vox.box(r > 6.5 ? 1 : 0, y, z, r > 6.5 ? 5 : 7, 1, 1, tread && r > 6 ? 0x343946 : rubber)
    if (r <= 4.75) {
      const spoke = Math.abs(y - 7) < 1 || Math.abs(z - 7) < 1 || Math.abs(Math.abs(y - 7) - Math.abs(z - 7)) < .7
      const color = r > 4 || r < 1.6 ? chrome : spoke ? 0x8797a4 : 0x263144
      for (const x of [0, 6]) vox.box(x, y, z, 1, 1, 1, color)
    }
  }
  vox.rebuild()
  vox.mesh.scale.x = depth / (7 * step)
  return vox.mesh
}

export function makeVehicle(kind: Kind, color: number): VehicleModel {
  const raced = kind === 'gt' || kind === 'rs'
  const passenger = kind === 'sedan' || kind === 'taxi' || kind === 'pickup'
  const armored = kind === ramVan.kind && color === ramVan.color
  const shell = raced ? coupe(color, kind === 'rs') : passenger ? roadCar(kind, color)
    : kind === 'tuktuk' ? rickshaw(color) : kind === 'deux' ? vintage(color) : hauler(kind, color, armored)
  shell.rebuild()
  const { unit, nx, ny, nz } = shell
  const root = new THREE.Group()
  const height = ny * unit, length = nz * unit, width = nx * unit
  const wheels: THREE.Mesh[] = []
  root.add(shell.mesh)
  const radius = kind === 'tuktuk' ? .30 : kind === 'deux' ? .34 : raced ? .43 : kind === 'pickup' ? .55 : passenger ? .43 : kind === 'van' ? .48 : .65
  const tread = kind === 'tuktuk' ? .23 : kind === 'deux' ? .18 : raced ? .34 : passenger ? .31 : .44
  const wheel = wheelGeometry(radius, tread)
  const axles = kind === 'tuktuk' ? [5, 18] : kind === 'deux' ? [7, 26] : raced ? [11, 39] : passenger ? [7, nz - 7] :
    kind === 'tanker' || kind === 'truck' ? [6, nz - 12, nz - 5] : [6, nz - (kind === 'van' ? 6 : 7)]
  for (const z of axles) for (const side of kind === 'tuktuk' && z === 5 ? [0] : [-1, 1]) {
    const mesh = wheels.length ? wheel.clone() : wheel
    mesh.position.set(side * (width / 2 - tread * .51), radius - height / 2, (z + .5) * unit - length / 2)
    wheels.push(mesh)
    root.add(mesh)
  }

  if (raced) {
    const details = new Boxes()
    details.box(0, -.162, length / 2 + .006, .64, .17, .04, trim)
      .box(0, -.162, length / 2 + .029, .58, .135, .012, 0xffc367)
    letters(details, 'PILEUP', 0, -.16, length / 2 + .037, .014, 0x472529, 0, .004)
    const plate = details.mesh()
    plate.castShadow = false
    plate.name = 'decal'
    root.add(plate)
    const bumper = new Boxes()
    for (const x of [-.67, .67]) {
      for (let dy = -2; dy <= 2; dy++) {
        const span = Math.abs(dy) === 2 ? 3 : 5
        bumper.box(x, -.407 + dy * .036, length / 2 + .035, span * .040, .036, .12, chrome)
        if (Math.abs(dy) < 2) bumper.box(x, -.407 + dy * .036, length / 2 + .10, (span - 2) * .040, .036, .016, 0x111825)
      }
    }
    const pipes = bumper.mesh()
    pipes.name = 'decal'
    root.add(pipes)
  } else if (armored || kind === 'pickup') {
    const badges = new Boxes()
    const rear = length / 2
    const plate = armored ? -.53 : -.423
    badges.box(0, plate, rear + .014, .60, .153, .045, trim)
      .box(0, plate, rear + .040, .52, .117, .012, 0xffc367)
    letters(badges, 'PILEUP', 0, plate + .002, rear + .049, .0124, 0x322036, 0, .008)
    letters(badges, armored ? 'RAM' : 'BRUISER', 0, armored ? .64 : .047, rear + .013,
      armored ? .083 : .031, armored ? 0xf7c744 : 0xc2dcf2, 0, .024)
    if (armored) {
      for (const side of [-1, 1]) {
        letters(badges, 'RAM', side * (width / 2 - unit + .023), .38, length * .12,
          .078, 0xecc14f, side > 0 ? 1 : 3, .014)
      }
    }
    const trimMesh = badges.mesh()
    trimMesh.castShadow = false
    trimMesh.name = 'decal'
    root.add(trimMesh)
  } else if (kind === 'bus' || kind === 'tanker' || kind === 'van' || kind === 'truck') {
    const decals = new Boxes()
    const sign = kind === 'bus' ? 'CITY 24' : kind === 'tanker' ? 'SUNCO' : kind === 'truck' ? 'POST' : 'EXPRESS'
    const y = (kind === 'bus' ? 11 : kind === 'tanker' ? 12.6 : kind === 'truck' ? 13 : 11) * unit - height / 2
    const z = kind === 'bus' ? 0 : length * .16
    const rim = (kind === 'tanker' ? 6.57 * unit : width / 2 - unit) + .016
    for (const side of [-1, 1]) {
      if (kind === 'truck') decals.box(side * rim, y, z, .06, .79, 2.16, 0x386687)
      letters(decals, sign, side * (rim + (kind === 'truck' ? .036 : 0)), y, z,
        kind === 'tanker' ? .095 : kind === 'bus' ? .048 : .062,
        kind === 'bus' || kind === 'van' ? ink : white, side > 0 ? 1 : 3, .02)
    }
    const badges = decals.mesh()
    badges.castShadow = false
    badges.name = 'decal'
    root.add(badges)
  }
  return { root, shell, wheels, width, length, height }
}

export function cloneVehicle(model: VehicleModel): VehicleModel {
  const shell = model.shell.cloneIntact()
  const root = new THREE.Group()
  root.add(shell.mesh)
  const wheels = model.wheels.map(wheel => wheel.clone())
  root.add(...wheels)
  for (const child of model.root.children) {
    if (child !== model.shell.mesh && !model.wheels.some(wheel => wheel === child)) root.add(child.clone())
  }
  return { ...model, root, shell, wheels }
}
