import * as THREE from 'three'
import { Boxes, letters } from './art'
import type { Target } from './city'
import { courses, pavements } from './courses'
import { Voxels } from './voxels'

export interface Neighborhood {
  group: THREE.Group
  solid: Boxes
  glow: Boxes
  targets: Target[]
  rand: () => number
  theme: number
}

type Facing = 0 | 1 | 2 | 3
const across = [[1, 0], [0, -1], [-1, 0], [0, 1]] as const
const out = [[0, 1], [1, 0], [0, -1], [-1, 0]] as const

interface Block {
  x: number
  z: number
  w: number
  d: number
  floors: number
  facing: Facing
  style: number
  shop: string
  blade?: boolean
  destructible?: boolean
  simple?: boolean
}

const styles = [
  { wall: 0xbc5942, dark: 0x8f4336, light: 0xdf8965, cap: 0xf8ce9e, sign: 0xbd302d, stripe: 0xffc56a },
  { wall: 0xe5b77e, dark: 0xa97655, light: 0xf8cf96, cap: 0xffe4b3, sign: 0x1a6797, stripe: 0x44bac6 },
  { wall: 0x55a49d, dark: 0x397370, light: 0x88c2ad, cap: 0xf6e4ba, sign: 0x237655, stripe: 0xcbe177 },
  { wall: 0x8f7c9e, dark: 0x665d7e, light: 0xb8a8c6, cap: 0xe1c5bf, sign: 0x833674, stripe: 0xf996af },
  { wall: 0xca7650, dark: 0x9a5040, light: 0xed9b6a, cap: 0xf4d8ac, sign: 0xa03022, stripe: 0xfba64a },
  { wall: 0x526682, dark: 0x34445f, light: 0x6b83a0, cap: 0x8795ba, sign: 0x902e83, stripe: 0xe97eb7 },
  { wall: 0x465168, dark: 0x30364d, light: 0x5e8ba3, cap: 0x7a95ae, sign: 0x126381, stripe: 0x4ce3e8 },
  { wall: 0xf0bb7f, dark: 0xbd7e4c, light: 0xffd9a5, cap: 0xffe8b5, sign: 0xb83d47, stripe: 0xfcf2be },
  { wall: 0x87b38d, dark: 0x568b79, light: 0xb0d0a4, cap: 0xefe0a8, sign: 0x178888, stripe: 0xf7e099 },
  { wall: 0xe7cda7, dark: 0xab9279, light: 0xf7dfb9, cap: 0xffebce, sign: 0xaf2f31, stripe: 0xffeed0 },
  { wall: 0xe2c4a8, dark: 0x988770, light: 0xeed6ba, cap: 0xffe5bd, sign: 0x304e65, stripe: 0xe0a45a },
]

function storefront(s: Neighborhood, block: Block, face: (x: number, y: number, z: number) => THREE.Vector3,
  p: (x: number, y: number, z: number, w: number, h: number, d: number, c: number) => void,
  color: typeof styles[number]) {
  const { w, d, facing } = block
  const glass = s.theme === 2 ? 0x42566e : 0x407684
  let facade: Target | undefined
  if (block.destructible) {
    const unit = .27, nx = Math.floor(w / unit), ny = 13, nz = 4
    const panel = new Voxels(nx, ny, nz, unit)
    panel.box(0, 0, 1, nx, ny, 2, color.light).box(0, 0, 2, nx, 2, 2, color.dark)
      .box(0, 11, 2, nx, 2, 2, color.wall)
    const segments = Math.max(3, Math.floor(nx / 11))
    for (let j = 0; j < segments; j++) {
      const start = 2 + Math.floor(j * (nx - 4) / segments)
      const end = 1 + Math.floor((j + 1) * (nx - 4) / segments)
      const columns = end - start
      const door = j === Math.floor(segments / 2)
      const low = door ? 0 : 3
      panel.box(start, low, 1, columns, 11 - low, 2, 0)
        .box(start, low, 2, columns, 11 - low, 1, glass)
        .box(start, 8, 3, columns, 1, 1, color.dark)
        .box(start + Math.floor(columns / 2), low, 3, 1, 8 - low, 1, color.dark)
        .box(start, low + 1, 2, Math.max(1, columns - 2), 1, 1, 0x75a4a1)
      for (let k = 0; k < columns - 2; k++) panel.box(start + k, 9 - Math.floor(k / 2), 2, 1, 1, 1,
        door ? 0x648c98 : s.theme === 2 ? 0xeab783 : 0x78a4af)
      if (door) panel.box(start + Math.floor(columns / 2) + 1, 4, 3, 1, 1, 1, 0xeac28c)
    }
    panel.rebuild()
    const center = face(0, .23 + ny * unit / 2, -.54)
    panel.mesh.position.copy(center)
    panel.mesh.rotation.y = facing * Math.PI / 2
    s.group.add(panel.mesh)
    facade = { kind: 'storefront', obj: panel.mesh, center,
      size: new THREE.Vector3(facing % 2 === 0 ? nx * unit : nz * unit, ny * unit, facing % 2 === 0 ? nz * unit : nx * unit),
      vox: panel, value: 9500, fixed: true }
    s.targets.push(facade)
    const obj = new THREE.Group()
    const interior = face(0, 1.87, -d * .63)
    const depth = d * .70
    obj.position.copy(interior)
    s.group.add(obj)
    s.targets.push({ kind: 'building', obj, center: interior,
      size: new THREE.Vector3(facing % 2 === 0 ? w - .15 : depth, 3.3, facing % 2 === 0 ? depth : w - .15),
      value: 0, fixed: true })
  } else {
    p(0, 1.97, -d / 2, w, 3.50, d, color.wall)
    const count = Math.max(2, Math.floor(w / 2.5))
    for (let i = 0; i < count; i++) {
      const x = (i - (count - 1) / 2) * Math.min(2.4, w / count)
      p(x, 1.71, .018, Math.min(2.1, w / count - .15), 2.65, .065, color.dark)
      p(x, 1.71, .055, Math.min(1.86, w / count - .27), 2.42, .035, glass)
      p(x - .45, 2.39, .079, .87, .21, .018, 0x6f9cad)
      p(x, 1.6, .088, .07, 2.39, .045, color.dark)
    }
  }
  p(0, 3.92, .20, w + .18, .42, .54, color.dark)
  p(0, 4.11, .24, w + .30, .15, .63, color.cap)
  p(0, 4.63, .11, Math.min(w - .4, block.shop.length * 1.02 + 1.1), 1.16, .34, color.sign)
  const title = face(0, 4.64, .302)
  letters(s.theme === 2 ? s.glow : s.solid, block.shop, title.x, title.y, title.z,
    Math.min(.135, (w - .8) / (block.shop.length * 6)), 0xffebbc, facing)
  if (!block.simple && block.shop !== 'MOTEL' && block.shop !== 'FUEL') {
    const awning = new Boxes()
    const awn = (x: number, y: number, z: number, w: number, h: number, d: number, c: number) => {
      if (!facade) { p(x, y, z, w, h, d, c); return }
      const point = face(x, y, z)
      awning.box(point.x, y, point.z, facing % 2 === 0 ? w : d, h, facing % 2 === 0 ? d : w, c)
    }
    const strips = Math.floor((w - .55) / .57)
    for (let i = 0; i < strips; i++) {
      const x = (i - (strips - 1) / 2) * .57
      const c = i % 2 === 0 ? color.sign : color.stripe
      for (let a = 0; a < 4; a++) awn(x, 3.71 - a * .085, .36 + a * .33, .57, .155, .335, c)
      awn(x, 3.30, 1.41, .57, .24, .13, c)
    }
    if (facade) {
      const obj = awning.mesh()
      const bounds = obj.geometry.boundingBox!
      const center = bounds.getCenter(new THREE.Vector3())
      const size = bounds.getSize(new THREE.Vector3())
      obj.geometry.translate(-center.x, -center.y, -center.z)
      obj.position.copy(center)
      const target = { kind: 'awning', obj, center, size, value: 2600 }
      facade.linked = target
      s.group.add(obj)
      s.targets.push(target)
    }
  }
}

function building(s: Neighborhood, b: Block) {
  const { x, z, w, d, facing, floors } = b
  const color = styles[b.style % styles.length], [rx, rz] = across[facing], [fx, fz] = out[facing]
  const front = (a: number, y: number, n: number) => new THREE.Vector3(x + rx * a + fx * (d / 2 + n), y, z + rz * a + fz * (d / 2 + n))
  const p = (a: number, y: number, n: number, width: number, h: number, depth: number, c: number) => {
    const point = front(a, y, n)
    s.solid.box(point.x, y, point.z, facing % 2 === 0 ? width : depth, h, facing % 2 === 0 ? depth : width, c)
  }
  const roof = 5.38 + floors * 2.58
  const base = b.destructible ? 3.72 : .23
  const collider = new THREE.Group()
  const center = new THREE.Vector3(x, (roof + base) / 2, z)
  collider.position.copy(center)
  s.group.add(collider)
  s.targets.push({ kind: 'building', fixed: true, obj: collider, center, value: 0,
    size: new THREE.Vector3(facing % 2 === 0 ? w : d, roof - base, facing % 2 === 0 ? d : w) })
  p(0, (roof + 3.72) / 2, -d / 2, w, roof - 3.72, d, color.wall)
  if (b.destructible) {
    p(0, 1.96, -d + .49, w, 3.46, .98, color.dark)
    for (const side of [-1, 1]) p(side * (w / 2 - .24), 1.96, -d / 2 - .47, .48, 3.46, d - .95, color.dark)
    p(0, .29, -d / 2 - .50, w - .94, .12, d - 1, 0x89877c)
  }
  storefront(s, b, front, p, color)
  for (let row = 0; row < floors; row++) {
    const y = 6.42 + row * 2.58
    p(0, y - 1.28, .06, w + .06, .10, .12, color.light)
    for (const side of [-1, 1]) {
      p(side * (w / 2 - .36), y, .09, .53, 2.46, .18, row % 2 === 1 ? color.light : color.dark)
      p(side * (w / 2 + .02), y - 1.28, -d / 2, .16, .10, d + .05, color.light)
    }
    const count = Math.max(2, Math.floor((w - .45) / (b.simple ? 2.65 : 2.04)))
    for (let i = 0; i < count; i++) {
      const a = (i - (count - 1) / 2) * (w - .9) / count
      const lit = s.theme === 2 && s.rand() > .45
      const cool = [0x35607f, 0x4c7893, 0x45748a, 0x628da2][(i + row) % 4]
      p(a, y, .022, 1.38, 1.75, .11, color.dark)
      p(a, y, .083, 1.16, 1.51, .07, lit ? 0xdd9667 : cool)
      if (b.simple) continue
      p(a - .19, y + .39, .126, .63, .17, .025, lit ? 0xf9d395 : 0x8cb4c3)
      p(a, y - .30, .13, 1.10, .055, .037, 0x487081)
      p(a, y, .143, .058, 1.51, .045, color.dark)
      p(a, y - .90, .16, 1.56, .19, .38, color.cap)
      p(a, y + .88, .095, 1.41, .12, .24, color.light)
      if ((b.style === 0 || b.style === 3) && i % 3 === 1 && row % 2 === 0) {
        p(a, y - .98, .46, 1.86, .17, .76, color.dark)
        p(a, y - .38, .84, 1.83, .092, .077, 0x433c47)
        for (let bar = -3; bar <= 3; bar++) p(a + bar * .27, y - .65, .84, .046, .53, .055, 0x544455)
        p(a - .88, y - .39, .46, .07, .09, .78, 0x433c47)
        p(a + .88, y - .39, .46, .07, .09, .78, 0x433c47)
      }
    }
    if (!b.simple && s.theme === 4 && (row === 0 || row === 2)) {
      p(0, y - .83, .47, w - .42, .19, .87, color.cap)
      p(0, y - .15, .92, w - .44, .083, .075, 0x313541)
      p(0, y - .57, .91, w - .48, .061, .069, 0x313541)
      for (let a = 1; a < w * 3.7; a++) p(-w / 2 + a * .27, y - .47, .92, .038, .64, .071, 0x3a3f49)
    }
    const sideCount = Math.floor(d / 2.47)
    for (const side of [-1, 1]) for (let k = 0; k < sideCount; k++) {
      const n = -1.5 - k * 2.35
      if (n < -d + .84) continue
      if (b.simple && k % 2 === 1) continue
      p(side * (w / 2 + .03), y, n, .12, 1.61, 1.37, color.dark)
      p(side * (w / 2 + .107), y, n, .05, 1.35, 1.13, k % 2 === 0 ? 0x3b668b : 0x517f9e)
      p(side * (w / 2 + .154), y + .43, n + .11, .047, .20, .77, 0x79a4bc)
      p(side * (w / 2 + .11), y - .83, n, .30, .14, 1.50, color.cap)
    }
    if (!b.simple && (b.style === 0 || b.style === 4)) for (let j = 0; j < w; j++) {
      const px = -w / 2 + .6 + j * .89, py = y + (s.rand() - .5) * 2
      if (px < w / 2 - .4) p(px, py, .014, .19 + s.rand() * .41, .11, .045, j % 2 === 0 ? color.dark : color.light)
    }
  }
  p(0, roof - .075, -d / 2, w + .54, .22, d + .54, color.light)
  p(0, roof + .145, -d / 2, w + .74, .24, d + .74, color.cap)
  p(0, roof + .28, -d / 2, w - .44, .07, d - .45, 0x6e7178)
  if (s.theme === 4) {
    for (let tier = 0; tier < 7; tier++) p(0, roof + .36 + tier * .36, -d / 2, w - tier * .56, .38, d - tier * .62, tier % 2 ? 0x465973 : 0x566580)
    for (let a = -w / 2 + 1.43; a < w / 2 - 1.1; a += 2.65) {
      p(a, roof + 1.19, -.42, 1.31, 1.55, .90, color.cap)
      p(a, roof + 1.23, .05, .79, .91, .09, 0x415a75)
      p(a, roof + 2.01, -.42, 1.57, .26, 1.17, 0x3b4a61)
      p(a, roof + 2.20, -.42, 1.01, .23, .92, 0x4a5c75)
    }
    for (const side of [-1, 1]) {
      p(side * w * .28, roof + 2.9, -d * .61, .81, 1.62, .86, 0xb97859)
      p(side * w * .28, roof + 3.74, -d * .61, .96, .18, .96, color.cap)
    }
    if (b.blade) {
      p(0, 5.64, .63, .084, 1.45, .087, 0x636f78)
      for (const [i, c] of [0x305f9d, 0xfff2d6, 0xdb493d].entries()) p(.21 + i * .46, 5.88, .69 + i * .045, .47, .81 - i * .054, .12, c)
    }
    return
  }
  if (s.theme === 3) {
    for (let tier = 0; tier < 5; tier++) p(0, roof + .42 + tier * .34, -d / 2, w + .48 - tier * .39, .36, d + .35 - tier * .92, tier % 2 ? 0x397777 : 0x559892)
    return
  }
  for (const side of [-1, 1]) {
    p(0, roof + .54, -d / 2 + side * (d / 2 - .20), w + .04, .55, .32, color.wall)
    p(side * (w / 2 - .15), roof + .54, -d / 2, .31, .55, d - .33, color.wall)
  }
  p(w * .25, roof + .73, -d * .61, 2.32, .84, 1.94, 0x969da4)
  p(w * .25, roof + 1.19, -d * .61, 2.45, .15, 2.05, 0xc0c2b9)
  for (let slot = 0; slot < 4; slot++) p(w * .25, roof + .52 + slot * .14, -d * .61 + .98, 1.82, .06, .052, 0x636f7a)
  if (s.theme === 0 && (b.style === 0 || b.style === 2 || b.blade)) {
    const a = -w * .21, n = -d * .36
    for (const side of [-1, 1]) for (const back of [-1, 1]) p(a + side * .69, roof + .92, n + back * .69, .13, 1.30, .13, 0x4b5561)
    p(a, roof + 2.10, n, 1.81, 1.32, 1.85, 0x9a674b)
    p(a, roof + 2.14, n, 1.99, .13, 1.99, 0x575b61)
    p(a, roof + 2.82, n, 2.01, .21, 2.01, 0x6b7e86)
    p(a, roof + 3.00, n, 1.57, .19, 1.60, 0x809397)
    p(a, roof + 3.13, n, .96, .15, 1.01, 0x9daba7)
  }
  if (b.blade) {
    const name = b.shop, num = name.length
    const outwards = 1.14
    const a = w / 2 - 1.14
    const yy = 5.6 + num * .57
    const lit = s.theme === 2 ? 0xffa6d8 : 0xffefbc
    p(a, yy, outwards, .30, num * 1.10 + .78, 1.74, color.sign)
    p(a, yy, outwards, .34, num * 1.10 + .44, 1.53, color.cap)
    p(a, yy, outwards, .38, num * 1.10 + .29, 1.42, color.sign)
    p(a, yy + num * .55 + .15, outwards, .53, .24, 1.90, color.stripe)
    p(a, yy - num * .55 - .15, outwards, .53, .24, 1.90, color.stripe)
    for (let i = 0; i < num; i++) {
      const letterY = yy + ((num - 1) / 2 - i) * 1.1
      for (const side of [-1, 1]) {
        const point = front(a + side * .21, letterY, outwards)
        const signFace = ((facing + (side === 1 ? 1 : 3)) % 4) as Facing
        letters(s.theme === 2 ? s.glow : s.solid, name[i], point.x, point.y, point.z, .12, lit, signFace)
      }
    }
    if (s.theme === 2) {
      const a = w * -.15, yy = 6.55
      p(a, yy, .11, w * .55, 2.25, .48, color.sign)
      const sign = front(a, yy, .38)
      letters(s.glow, name, sign.x, sign.y, sign.z, Math.min(.20, w * .49 / (name.length * 6)), b.style === 5 ? 0xff8fe5 : 0x74f2ff, facing)
    }
  }
}

export function blocks(s: Neighborhood) {
  if (s.theme === 1) return
  const shopSets = [
    ['THEATER', 'DINER', 'MOTEL', 'PIZZA', 'MARKET', 'BAKERY'],
    [],
    ['RAMEN', 'ARCADE', 'NEON', 'SUSHI', 'METRO', 'KARAOKE'],
    ['FRUIT', 'NOODLES', 'TEA', 'MARKET', 'RICE', 'CAFE'],
    ['CAFE', 'HOTEL', 'PALAIS', 'FLEURS', 'BISTRO', 'SALON'],
  ]
  const names = shopSets[s.theme]
  const course = courses[s.theme]
  const style = (i: number) => s.theme === 0 ? i % 5 : 5 + (s.theme - 2) * 2 + i % 2
  const walks = pavements(s.theme)
  for (const rect of walks) {
    const side = rect.x0 < 0 ? -1 : 1
    const south = Math.min(rect.z1 - 1.1, course.startZ + 3)
    const north = Math.max(rect.z0 + 1.1, -61)
    const plots = Math.floor((south - north + 3.2) / 14)
    if (!plots) continue
    const pitch = (south - north) / plots
    const lot: Neighborhood = { ...s, solid: new Boxes() }
    let batch = 0
    for (let i = 0; i < plots; i++) {
      const z = south - pitch * (i + .5)
      const w = pitch - 1.55 - s.rand() * 1.4
      if (s.theme === 2 && Math.abs(z) < 6.8 + w / 2) continue
      if (s.theme === 3 && side > 0 && z + w / 2 > course.startZ - 55 && z - w / 2 < course.startZ - 19) continue
      const d = 9.5 + s.rand() * 4.6
      const garage = z > course.startZ - 38
      const impact = course.bands.some(b => Math.abs(z - b.z) < b.half + 13) || (s.theme === 4 && Math.abs(z) < 45)
      const detailed = garage || impact || i % 3 === 0
      const floors = s.theme === 4 ? 4 : s.theme === 3 ? 1 + (i % 3 === 1 ? 1 : 0)
        : s.theme === 2 ? 4 + (i * 3 + (side > 0 ? 1 : 0)) % 4 : 2 + Math.floor(s.rand() * 3)
      building(lot, { x: side * (course.half + (s.theme === 4 ? 4.8 : 3.7) + d / 2), z, w, d, floors,
        facing: side > 0 ? 3 : 1, style: style(i + (side > 0 ? 1 : 0)), shop: names[(i + (side > 0 ? 1 : 0)) % names.length],
        blade: detailed && (garage || impact) && i % 2 === (side > 0 ? 1 : 0), destructible: impact || (garage && i < 2), simple: !detailed })
      if (++batch === 4) {
        s.group.add(lot.solid.mesh())
        lot.solid = new Boxes()
        batch = 0
      }
    }
    if (batch) s.group.add(lot.solid.mesh())
  }
  for (const b of course.bands) {
    if (b.deck || s.theme === 4) continue
    for (const side of [-1, 1]) for (const end of [-1, 1]) {
      if (b.side === (side < 0 ? 'right' : 'left')) continue
      const x = side * (course.half + 31)
      const d = 11
      const z = b.z + end * (b.half + d / 2 + 3.45)
      if (course.bands.some(deck => deck.deck !== undefined && Math.abs(z - deck.z) < deck.half + d / 2 + 1.6)) continue
      if (!walks.some(rect => x > rect.x0 && x < rect.x1 && z - d / 2 > rect.z0 && z + d / 2 < rect.z1)) continue
      building(s, { x, z, w: 13, d, floors: s.theme === 3 ? 2 : 3, facing: end < 0 ? 0 : 2,
        style: style(end < 0 ? 1 : 0), shop: names[(end < 0 ? 2 : 3)], destructible: true })
    }
  }
  if (s.theme === 4) for (const side of [-1, 1]) for (const end of [-1, 1]) {
    building(s, { x: side * 41.2, z: end * 38.4, w: 19, d: 14.5, floors: 4, facing: end < 0 ? 0 : 2,
      style: style(side > 0 ? 0 : 1), shop: side > 0 ? 'PALAIS' : 'CAFE', blade: true, destructible: true })
  }
}

export function midground(s: Neighborhood) {
  if (s.theme === 1) return
  const walls = [[0xb47b62, 0xbc9d85, 0xc59e7a], [], [0x44516a, 0x53506d, 0x405d74],
    [0xc4ad7c, 0x87aa91, 0xd3a683], [0xc9b396, 0xd9bda1, 0xc6b3a4]][s.theme]
  const b = new Boxes()
  for (const { x0, x1, z0, z1 } of pavements(s.theme)) for (const n of [58, 76, 94]) {
    const x = (x0 < 0 ? -1 : 1) * n
    for (let z = z0 + 8 + (n % 3) * 2; z < z1 - 7; z += 21) {
      if (s.theme === 2 && Math.abs(z) < 14) continue
      if (s.theme === 3 && x === -58 && Math.abs(z + 44) < 11) continue
      const d = 9 + s.rand() * 3.5, w = 9 + s.rand() * 4, h = (s.theme === 3 ? 4.6 : 6.0) + s.rand() * 4.5
      const c = walls[Math.floor(s.rand() * walls.length)]
      b.box(x, h / 2 + .21, z, w, h, d, c).box(x, h + .22, z, w + .55, .32, d + .46, s.theme === 3 ? 0x558977 : 0x6c7684)
      for (let y = 2.1; y < h - 1; y += 2.1) for (let i = -2; i <= 2; i++) {
        b.box(x + i * w * .173, y, z + d / 2 + .04, w * .108, .91, .095, 0x69889d)
        b.box(x - Math.sign(x) * (w / 2 + .045), y, z + i * d * .17, .09, .91, d * .103, 0x5c8090)
      }
      if (s.theme !== 2) b.box(x + 5, .39, z - d / 2 - 2, 3.4, .34, 1.45, 0x82a369)
    }
  }
  s.group.add(b.mesh())
}

export function skyline(s: Neighborhood) {
  const bases = s.theme === 2
    ? [0x333d61, 0x505278, 0x553e68, 0x425377]
    : [0x809baa, 0x7e93a9, 0xa2adaa, 0x96a4b7, 0x98a0ad]
  const { solid: b, rand } = s
  for (let row = 0; row < 3; row++) for (let col = -5; col <= 5; col++) {
    const x = col * (row < 2 ? 12.7 : 19) + (rand() - .5) * 6
    const z = -73 - row * 17.8 + (rand() - .5) * 7
    if (Math.abs(x) < 30) continue
    const w = 6 + rand() * 7, d = 6 + rand() * 6
    const height = (row < 2 ? 11 : 13) + rand() * 17 + (col % 4 === 0 ? 6 : 0)
    const c = bases[Math.floor(rand() * bases.length)]
    b.box(x, height / 2, z, w, height, d, c)
      .box(x, height - .43, z, w + .46, .59, d + .51, c)
      .box(x, height + .5, z, w * .77, 1.4, d * .75, c)
    if (rand() > .32) {
      b.box(x + w * .10, height + 2.0, z, w * .42, 2.6, d * .45, c)
      b.box(x + w * .08, height + 4.25, z, .17, 2.07, .18, 0x637d92)
      b.box(x + w * .08, height + 5.33, z, .235, .26, .24, 0xec8d70)
    }
    const levels = Math.floor(height / 3.2)
    const span = Math.floor(w / 1.59)
    const sides = Math.floor(d / 1.87)
    for (let i = 1; i < levels; i++) {
      const yy = 1.9 + i * 3.15
      for (let j = 0; j < span; j++) {
        const pick = rand()
        const c = s.theme === 2 ? (pick > .75 ? 0xffb983 : pick > .54 ? 0x7971b3 : 0x46628e) :
          pick > .82 ? 0xb1c3c6 : pick > .47 ? 0x7198b6 : 0x5b86a6
        b.box(x + (j - (span - 1) / 2) * 1.51, yy, z + d / 2 + .027, .96, 1.25, .107, c)
      }
      for (let j = 0; j < sides; j++) {
        const c = s.theme === 2 ? (rand() > .76 ? 0xdb9ca7 : 0x52688f) : 0x6a8da6
        const side = x > 0 ? -1 : 1
        b.box(x + side * (w / 2 + .031), yy, z + (j - (sides - 1) / 2) * 1.80, .09, 1.24, 1.04, c)
      }
    }
  }
}
