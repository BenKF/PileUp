import * as THREE from 'three'
import { Boxes, contact, letters, rng, shadowStyle } from './art'
import { blocks, midground, skyline, type Neighborhood } from './buildings'
import { courses, pavements, type Ramp } from './courses'
import { flyover, newYork, paris, port, temple, tokyoTower } from './landmarks'
import { streets } from './streets'
import { Voxels } from './voxels'

export interface Target {
  kind: string
  obj: THREE.Object3D
  center: THREE.Vector3
  size: THREE.Vector3
  value: number
  vox?: Voxels
  explosive?: boolean
  fixed?: boolean
  hitCenter?: THREE.Vector3
  hitSize?: THREE.Vector3
  linked?: Target
}

const curb = .23

function prop(s: Neighborhood, kind: string, x: number, y: number, z: number,
  boxes: Boxes, value: number, explosive = false, angle = 0, post?: [number, number, number], glow?: Boxes) {
  const mesh = boxes.mesh()
  mesh.position.set(x, y, z)
  mesh.rotation.y = angle
  mesh.updateMatrixWorld()
  const box = new THREE.Box3().setFromObject(mesh)
  const center = box.getCenter(new THREE.Vector3())
  mesh.geometry.translate(...center.clone().sub(mesh.position).applyAxisAngle(new THREE.Vector3(0, 1, 0), -angle).negate().toArray())
  mesh.position.copy(center)
  s.group.add(mesh)
  if (glow) {
    const source = glow.mesh()
    source.material.dispose()
    const light = new THREE.Mesh(source.geometry, new THREE.MeshBasicMaterial({ vertexColors: true }))
    s.group.add(light)
    mesh.attach(light)
  }
  const target: Target = { kind, obj: mesh, center, size: box.getSize(new THREE.Vector3()), value, explosive }
  if (post) {
    target.hitSize = new THREE.Vector3(...post)
    target.hitCenter = new THREE.Vector3(x, y + post[1] / 2, z)
  }
  s.targets.push(target)
  return target
}

function hydrant(s: Neighborhood, x: number, z: number) {
  const body = new Boxes()
  body.box(0, .08, 0, .36, .16, .34, 0xac301d).box(0, .32, 0, .27, .37, .27, 0xe84428)
    .box(0, .50, 0, .31, .11, .31, 0xff7543).box(0, .575, 0, .23, .069, .23, 0xff8a45)
    .box(0, .62, 0, .12, .06, .13, 0xd64425).box(0, .33, .19, .18, .17, .15, 0xfca45e)
    .box(-.17, .31, 0, .13, .15, .15, 0xa43020).box(.17, .31, 0, .13, .15, .15, 0xde5730)
  prop(s, 'hydrant', x, curb, z, body, 1100)
}

function mailbox(s: Neighborhood, x: number, z: number) {
  const body = new Boxes()
  for (const a of [-.22, .22]) for (const b of [-.17, .17]) body.box(a, .16, b, .10, .32, .10, 0x475366)
  body.box(0, .59, 0, .59, .63, .50, 0x28658d).box(0, .91, 0, .52, .16, .46, 0x377dac)
    .box(0, 1.016, 0, .43, .078, .41, 0x5999be).box(0, .81, .265, .32, .105, .055, 0x173653)
    .box(0, .64, .268, .24, .10, .034, 0xe9e4cb)
  prop(s, 'mailbox', x, curb, z, body, 700, false, x > 0 ? -.36 : .32)
}

function bin(s: Neighborhood, x: number, z: number, color = 0x307364) {
  const body = new Boxes()
  body.box(0, .33, 0, .58, .60, .48, color).box(0, .67, -.012, .65, .126, .54, 0x2b464c)
    .box(0, .49, .247, .32, .077, .032, 0x93b9a4)
  for (const a of [-.21, .21]) body.box(a, .07, .15, .11, .14, .13, 0x293440)
  prop(s, 'bin', x, curb, z, body, 420)
}

function cone(s: Neighborhood, x: number, z: number) {
  const body = new Boxes()
  body.box(0, .043, 0, .43, .082, .42, 0x36404a)
  for (let i = 0; i < 5; i++) {
    const w = .33 - .051 * i
    body.box(0, .13 + i * .092, 0, w, .092, w, i === 2 ? 0xffedd0 : i === 4 ? 0xff882e : 0xf86521)
  }
  prop(s, 'cone', x, .014, z, body, 160, false, .2)
}

function barrier(s: Neighborhood, x: number, z: number, angle: number) {
  const body = new Boxes()
  for (const a of [-.56, .56]) body.box(a, .065, 0, .34, .13, .49, 0x383f4c)
    .box(a, .37, 0, .105, .55, .105, 0xf17a35).box(a, .77, .012, .16, .17, .15, 0xffbe47)
  body.box(0, .50, 0, 1.55, .33, .11, 0xf4ead4)
  for (let i = -3; i <= 3; i++) body.box(i * .206, .50, 0, .092, .333, .114, 0xf77b33)
  prop(s, 'barrier', x, 0, z, body, 400, false, angle)
}

function wall(s: Neighborhood, x: number, z: number) {
  const vox = new Voxels(4, 5, 14, .26)
  const effects = [0xe7bc8e, 0xe8b57d, 0xe2a976, 0xe1b98c]
  for (let i = 0; i < vox.nz; i++) for (let row = 0; row < 4; row++) {
    vox.box(0, row, i, i % 3 === 0 || row === 0 ? 4 : 3, 1, 1, effects[Math.floor(s.rand() * effects.length)])
  }
  vox.box(0, 4, 0, 4, 1, 14, 0xf0d5a9)
  vox.rebuild()
  const center = new THREE.Vector3(x, curb + vox.ny * vox.unit / 2, z)
  vox.mesh.position.copy(center)
  s.group.add(vox.mesh)
  s.targets.push({ kind: 'planter wall', obj: vox.mesh, center, size: new THREE.Vector3(1.04, 1.30, 3.64), value: 2500, vox, fixed: true })
}

function bushes(b: Boxes, x: number, y: number, z: number, scale: number) {
  b.box(x, y + .28 * scale, z, 1.54 * scale, .55 * scale, .82 * scale, 0x347948)
    .box(x - .44 * scale, y + .48 * scale, z, .61 * scale, .48 * scale, .79 * scale, 0x538a42)
    .box(x + .35 * scale, y + .43 * scale, z + .12 * scale, .66 * scale, .53 * scale, .59 * scale, 0x659844)
    .box(x - .10 * scale, y + .67 * scale, z - .10 * scale, .81 * scale, .29 * scale, .49 * scale, 0x84a84c)
}

function tree(s: Neighborhood, x: number, z: number, scale: number) {
  const b = new Boxes()
  const p = (a: number, y: number, n: number, w: number, h: number, d: number, c: number) =>
    b.box(a * scale, y * scale, n * scale, w * scale, h * scale, d * scale, c)
  p(0, .10, 0, 1.46, .20, 1.42, 0x736b59)
  p(0, .222, 0, 1.24, .06, 1.22, 0x696044)
  p(0, 1.37, 0, .32, 2.69, .33, 0x795637)
  p(-.18, 1.67, -.025, .17, 1.74, .20, 0x9a7048)
  p(.35, 2.44, 0, .67, .20, .19, 0x81603d)
  p(.57, 2.71, 0, .23, .65, .23, 0x81603d)
  if (s.theme === 4) {
    p(0, 3.26, 0, 2.58, 1.68, 2.31, 0x749946)
    p(-.22, 3.88, .12, 2.21, .89, 2.04, 0x9cb960)
    p(.15, 4.38, -.06, 1.62, .45, 1.70, 0xa7bc63)
    p(.92, 3.43, .91, .77, 1.11, .65, 0x96ad53)
    prop(s, 'tree', x, curb, z, b, 3800, false, 0, [.33 * scale, 2.78 * scale, .33 * scale])
    return
  }
  const clumps = [
    [-.64, 3.01, .17, 1.55, 1.06, 1.58, 0x427d3f],
    [.65, 3.08, -.17, 1.60, 1.36, 1.52, 0x559643],
    [.12, 3.87, -.11, 1.84, 1.36, 1.55, 0x78a84b],
    [-.78, 3.73, -.49, 1.01, .93, 1.33, 0x6d9d44],
    [.87, 3.70, .23, 1.11, .75, 1.28, 0x74a742],
    [.08, 3.29, .78, 1.04, 1.00, .81, 0x589e47],
    [-.33, 4.48, .23, 1.04, .63, .96, 0x94b652],
    [.54, 4.45, -.49, .95, .61, .79, 0x8aac47],
    [-1.05, 3.32, .62, .62, .60, .55, 0x5a9747],
  ]
  for (const [a, y, n, w, h, d, c] of clumps) p(a, y, n, w, h, d, c)
  for (let i = 0; i < 8; i++) {
    const a = (s.rand() - .5) * 2.40, n = (s.rand() - .5) * 1.20
    p(a, 3.52 + s.rand() * .64, n, .36 + s.rand() * .29, .43, .47, i % 2 ? 0x86b34c : 0x64a34d)
  }
  prop(s, 'tree', x, curb, z, b, 3800, false, 0, [.33 * scale, 2.78 * scale, .33 * scale])
}

function lamp(s: Neighborhood, x: number, z: number, direction: number) {
  const b = new Boxes()
  const steel = 0x526267
  b.box(0, .12, 0, .38, .24, .37, 0x66696b).box(0, 2.37, 0, .11, 4.63, .13, steel)
    .box(0, 4.61, 0, .14, .73, .14, steel)
    .box(0, 4.90, direction * .45, .12, .12, .95, steel)
    .box(0, 4.92, direction * .93, .37, .156, .62, 0x454c55)
    .box(0, 4.817, direction * .93, .28, .08, .48, 0xffe3ad)
  const glow = s.theme === 2 ? new Boxes().box(x + direction * .93, curb + 4.778, z, .41, .016, .22, 0xffda91) : undefined
  prop(s, 'streetlamp', x, curb, z, b, 1800, false, Math.PI / 2, [.23, 4.90, .23], glow)
}

function signal(s: Neighborhood, x: number, z: number, direction: number, rotate: boolean, green: boolean) {
  const b = new Boxes()
  const glow = new Boxes()
  const iron = 0x535b62, amber = 0xf3a92f
  b.box(0, .15, 0, .48, .30, .46, 0x858582).box(0, 2.93, 0, .205, 5.81, .21, iron)
    .box(0, 5.79, 0, .27, .19, .27, 0x677780)
    .box(direction * 3.06, 5.72, 0, 6.20, .155, .16, iron)
    .box(direction * .42, 5.56, 0, .96, .18, .17, iron)
  for (const [distance, width] of [[3.0, 2.15], [5.74, 2.25]]) {
    const a = direction * distance
    b.box(a, 5.10, 0, .53, 1.40, .37, amber)
      .box(a, 5.12, .21, .44, 1.25, .12, 0x232a32)
      .box(a, 5.95, .02, width, .36, .085, 0x28696b)
    letters(b, distance < 4 ? 'CROSS' : 'JUNCTION', a, 5.952, .069, distance < 4 ? .042 : .037, 0xe5f4dc)
    for (let i = 0; i < 3; i++) {
      const y = 5.51 - i * .38
      b.box(a, y + .116, .335, .36, .07, .20, 0x303743)
      const isLit = i === (green ? 2 : 0)
      const c = i === 0 ? (isLit ? 0xff5234 : 0x6e302e) : i === 1 ? 0x795829 : (isLit ? 0x95f757 : 0x2a574a)
      b.box(a, y, .277, .255, .229, .06, c)
      if (isLit) {
        const bright = green ? 0xbaf978 : 0xff8048
        if (rotate) glow.box(x + .310, curb + y, z - a, .019, .151, .17, bright)
        else glow.box(x + a, curb + y, z + .310, .17, .151, .019, bright)
      }
    }
  }
  prop(s, 'traffic light', x, curb, z, b, 5400, false, rotate ? Math.PI / 2 : 0, [.23, 5.83, .23], glow)
}

function pump(s: Neighborhood, x: number, z: number, color: number) {
  const b = new Boxes()
  b.box(0, .094, 0, .65, .18, .58, 0x454f5b).box(0, .71, 0, .60, 1.15, .47, color)
    .box(0, 1.15, .25, .52, .58, .12, 0xf3dfac).box(0, 1.24, .324, .33, .18, .075, 0x38515a)
    .box(0, 1.26, .369, .24, .042, .025, 0x96d9b0).box(0, 1.54, 0, .59, .24, .46, 0xf5c56c)
    .box(.37, .63, .13, .085, .85, .08, 0x293645).box(.29, .24, .13, .205, .065, .08, 0x293645)
  return prop(s, 'fuel pump', x, curb, z, b, 6800, true)
}

function barrel(s: Neighborhood, x: number, z: number, c: number, explosive: boolean) {
  const b = new Boxes()
  b.box(0, .42, 0, .64, .76, .52, c).box(0, .42, 0, .50, .76, .62, c)
    .box(0, .10, 0, .67, .10, .58, 0x4a5862).box(0, .74, 0, .67, .085, .59, 0x59656d)
    .box(0, .42, 0, .65, .08, .62, 0xefbe54).box(.15, .789, .14, .095, .052, .102, 0xc6c9bc)
  prop(s, 'barrel', x, curb, z, b, explosive ? 2300 : 720, explosive)
}

function forecourt(s: Neighborhood, x: number, z: number, collapsible = false) {
  const b = s.solid
  const roof = collapsible ? new Boxes() : b
  b.box(x, .18, z, 12.3, .10, 9.0, 0xa7aaa3)
  roof.box(x, 4.62, z, 12.3, .57, 5.70, 0xf4dcab)
    .box(x, 4.89, z, 12.44, .20, 5.85, 0xf7b952)
    .box(x, 4.59, z + 2.9, 12.18, .28, .13, 0xe65f36)
    .box(x, 4.39, z + 2.95, 12.45, .077, .18, 0x348c8d)
  letters(s.theme === 2 ? s.glow : roof, 'SUNCO FUEL', x, 4.64, z + 2.984, .102, 0xffe6a6)
  const canopy = collapsible ? prop(s, 'canopy', 0, 0, 0, roof, 38000) : undefined
  for (const q of [-1, 1]) for (const t of [-1, 1]) {
    const px = x + q * 4.7, pz = z + t * 1.65
    if (canopy) {
      const post = new Boxes().box(0, 2.12, 0, .35, 4.24, .35, 0xe8e1bc).box(0, .28, 0, .42, .56, .42, 0xc65b3a)
      prop(s, 'support', px, curb, pz, post, 1800).linked = canopy
    } else {
      b.box(px, 2.35, pz, .35, 4.32, .35, 0xe8e1bc)
      b.box(px, .51, pz, .42, .66, .42, 0xc65b3a)
    }
  }
  for (const offset of [-3.1, -.9, 2.0]) {
    b.box(x + offset, .248, z + .38, 1.22, .11, 2.14, 0xe3cf9a)
    pump(s, x + offset, z + .38, offset > 1 ? 0x2d908a : 0xe66b37).linked = canopy
  }
  if (s.theme === 1) {
    for (let i = -1; i <= 1; i++) barrel(s, x + i * .78, z + 3.28, 0xf68231, true)
    for (let i = 0; i < 5; i++) {
      const color = [0xc45332, 0x488b8c, 0xc39452, 0x477a9a, 0xaf5843][i]
      const gx = x + 10 + i % 2 * 3.22, gy = (Math.floor(i / 2) + .5) * 2.38 + curb
      b.box(gx, gy, z + 1.5, 3.19, 2.35, 6.22, color)
      for (let r = -4; r <= 4; r++) b.box(gx + r * .329, gy, z + 4.652, .087, 2.19, .11, 0x6c665d)
      for (const side of [-1, 1]) b.box(gx + side * 1.57, gy, z + 4.652, .11, 2.32, .13, 0xd1a174)
    }
  }
}

function stuntRamp(s: Neighborhood, ramp: Ramp) {
  const { x, near, far, width, rise } = ramp
  const strip = (near - far) / 24
  for (let i = 0; i < 24; i++) {
    const height = (i + 1) * rise / 24, z = near - (i + .5) * strip
    s.solid.box(x, height / 2, z, width, height, strip, i % 2 ? 0x373f50 : 0x424b60)
      .box(x, height + .013, z + strip * .23, width - .38, .026, .061, 0x5f6d82)
    for (const side of [-1, 1]) {
      s.solid.box(x + side * (width / 2 - .104), height + .013, z, .204, .034, strip, i % 4 < 2 ? 0xffc42d : 0x1a1d29)
      s.glow.box(x + side * (width / 2 - .24), height + .024, z, .043, .030, strip * .95, 0x51e2ff)
    }
    for (const start of [4, 13]) {
      const stride = start + 4 - i
      if (stride < 0 || stride > 4) continue
      for (const side of stride === 0 ? [0] : [-1, 1]) {
        s.glow.box(x + side * stride * .169, height + .037, z, .41, .022, strip * .92, s.theme === 2 ? 0xffd566 : 0xffc540)
      }
    }
  }
}

function palm(s: Neighborhood, x: number, z: number, scale: number) {
  const b = new Boxes()
  const p = (u: number, y: number, v: number, w: number, h: number, d: number, c: number) =>
    b.box(u * scale, y * scale, v * scale, w * scale, h * scale, d * scale, c)
  for (let i = 0; i < 13; i++) p(i * .028, .23 + i * .39, 0, .36 - i * .010, .42, .34 - i * .010, i % 2 ? 0x9b7245 : 0xb58b4f)
  for (let arm = 0; arm < 8; arm++) {
    const a = Math.PI * arm / 4
    for (let i = 0; i < 7; i++) {
      const r = i * .34
      p(.32 + Math.cos(a) * r, 5.28 + Math.sin(i / 6 * Math.PI) * .59 - (i / 6) ** 2 * .54, Math.sin(a) * r,
        .68 - i * .054, .29, .66 - i * .054, (i + arm) % 3 === 0 ? 0x78aa48 : arm % 2 ? 0x4d9650 : 0x398c50)
    }
  }
  p(.33, 5.16, 0, .72, .47, .66, 0x778947)
  prop(s, 'tree', x, curb, z, b, 2800, false, 0, [.36 * scale, 5.3 * scale, .36 * scale])
}

function stall(s: Neighborhood, x: number, z: number, w: number, d: number, color: number, street = false) {
  const b = new Boxes()
  const baseline = street ? .014 : curb
  b.box(0, .49, 0, w * .85, .96, d * .74, 0x9c6444)
    .box(0, 1.02, 0, w * .94, .17, d * .83, 0xe0ae6a)
  for (const side of [-1, 1]) for (const end of [-1, 1]) {
    b.box(side * w * .437, 1.33, end * d * .36, .13, 2.66, .15, 0xad7752)
  }
  for (let i = 0; i < 9; i++) {
    const a = (i - 4) * w / 9
    b.box(a, 2.64, 0, w / 9, .16, d, i % 2 ? 0xffe2a0 : color)
      .box(a, 2.51, d * .48, w / 9, .21, .16, i % 2 ? 0xffe2a0 : color)
    if (i > 0 && i < 8) {
      b.box(a, 1.17, d * .23 * (i % 2 ? 1 : -1), w / 11, .22, d * .22, 0x754935)
      for (let j = -1; j < 2; j++) b.box(a + j * w / 41, 1.31 + (j % 2 ? .021 : .05),
        d * .23 * (i % 2 ? 1 : -1), w / 49, .14, .155, [0xfb8a37, 0xaacc4a, 0xf8d752, 0xd5614e][(i + j + 4) % 4])
    }
  }
  prop(s, 'market stall', x, baseline, z, b, 3700)
}

function lanterns(s: Neighborhood, x: number, z: number, spacing: number, n: number) {
  const b = s.solid
  b.box(x, 5.66, z + spacing * (n - 1) / 2, .053, .045, spacing * (n - 1) + .6, 0x3a3749)
  for (let i = 0; i < n; i++) {
    const p = z + i * spacing, y = 5.38 - (i % 2) * .09
    b.box(x, y, p, .40, .43, .441, 0xb84451).box(x, y + .273, p, .27, .12, .30, 0xe99f60)
    s.glow.box(x, y, p + .225, .26, .36, .014, 0xff8459)
  }
}

function vending(s: Neighborhood, x: number, z: number, color: number) {
  const b = new Boxes()
  b.box(0, .94, 0, .95, 1.88, .73, color).box(0, 1.18, .38, .76, 1.10, .13, 0x253655)
  for (let y = 0; y < 3; y++) for (let i = -2; i <= 2; i++) {
    b.box(i * .13, .99 + y * .22, .461, .087, .16, .036, [0xc1edf7, 0x9ddece, 0xff8f77, 0xf6d15a][(i + y + 4) % 4])
  }
  b.box(0, .48, .414, .53, .20, .02, 0x242b41)
  const glow = new Boxes().box(x, curb + 1.77, z + .457, .60, .13, .058, 0xdbfaff)
  prop(s, 'vending machine', x, curb, z, b, 1500, false, 0, undefined, glow)
}

function fuelTank(s: Neighborhood, x: number, z: number) {
  const b = new Boxes()
  b.box(0, .15, 0, 1.9, .30, 1.65, 0x61636d)
    .box(0, .88, 0, 1.55, 1.19, 1.38, 0xe69541).box(0, 1.52, 0, 1.23, .25, 1.29, 0xf4b250)
    .box(0, .85, 0, 1.59, .24, 1.43, 0xffcc69).box(.36, 1.72, 0, .40, .18, .39, 0x677075)
    .box(0, .96, .721, .60, .46, .075, 0xcc4634)
  prop(s, 'fuel tank', x, x > courses[1].half ? curb : .04, z, b, 8600, true)
}

export function buildCity(group: THREE.Group, index: number): Target[] {
  const theme = (index + courses.length) % courses.length
  const course = courses[theme]
  const s: Neighborhood = { group, solid: new Boxes(), glow: new Boxes(), targets: [], rand: rng(28259 + theme * 4597), theme }
  streets(group, theme)
  blocks(s)
  midground(s)
  if (theme === 0 || theme === 2) skyline(s)
  const shade = shadowStyle()
  const rects = pavements(theme)
  const onWalkway = (x: number, z: number, clearance = .7) => rects.some(r =>
    x > r.x0 + clearance && x < r.x1 - clearance && z > r.z0 + clearance && z < r.z1 - clearance)
  for (const side of [-1, 1]) {
    const x = side * (course.half + 1.65)
    for (let z = course.startZ - 14 + side * 2; z > -61; z -= theme === 4 ? 12.8 : 14.9) {
      if (theme === 2 && Math.abs(z) < 8.2) continue
      if (theme === 1 && Math.abs(z - 18.5) < 6.0 && side > 0) continue
      if (!onWalkway(x, z, 1.22)) continue
      if (theme === 3) palm(s, x + side * .35, z, .95 + s.rand() * .26)
      else if (theme !== 1 && (theme !== 2 || Math.floor(z) % 3 === 0)) {
        tree(s, x, z, (theme === 4 ? .99 : .76) + s.rand() * .18)
        group.add(contact(shade, x, .237, z, 3.73, 3.1))
      }
      if (onWalkway(x, z + 4.0)) lamp(s, side * (course.half + .84), z + 4, -side)
      if (theme === 4 && onWalkway(x, z - 4.4)) bushes(s.solid, x + side * .66, curb, z - 4.4, .76)
      if (theme === 2 && onWalkway(x, z - 3.4)) vending(s, x + side * 1.04, z - 3.4, side > 0 ? 0xc23f6c : 0x286b9a)
      if (theme === 0 && onWalkway(x, z - 4.0) && Math.floor(z) % 3 !== 0) hydrant(s, x - side * .65, z - 4)
      if (theme !== 1 && onWalkway(x, z + 6.5)) {
        if (theme === 0 && z > course.startZ - 24) mailbox(s, x, z + 6.5)
        else bin(s, x, z + 6.5, theme === 2 ? 0x4b5c86 : 0x3c7466)
      }
    }
  }
  for (const ramp of course.ramps) stuntRamp(s, ramp)
  if (theme !== 4) for (const b of course.bands) {
    if (b.deck) continue
    const x = (b.side === 'right' ? -1 : 1) * (course.half + .7)
    const z = b.z + b.half + 2.33
    if (onWalkway(x, z, .43)) signal(s, x, z, -Math.sign(x), false, true)
    const far = b.z - b.half - 2.32
    if (onWalkway(-x, far, .43)) signal(s, -x, far, Math.sign(x), false, false)
    if (theme !== 1) {
      const coneX = -Math.sign(x) * (course.half - .64)
      for (let i = 0; i < 3; i++) cone(s, coneX, z + 2.8 + i * .99)
      if (onWalkway(-x * 1.25, z + 3.5, 1.42)) wall(s, -x * 1.25, z + 3.5)
    }
  }
  if (theme === 0) newYork(s)
  if (theme === 1) {
    port(s)
    forecourt(s, 21.2, 18.5, true)
    fuelTank(s, 15.2, 12)
    fuelTank(s, -12, 13)
    for (const [x, z] of [[-13.6, 13.5], [-12.7, 14.55], [15.2, 14.0], [17.8, 14.6]]) barrel(s, x, z, 0xf28137, true)
    for (const side of [-1, 1]) for (const z of [95.5, 97.2]) cone(s, side * 2.50, z)
  }
  if (theme === 2) {
    flyover(s)
    tokyoTower(s)
    for (const side of [-1, 1]) {
      for (const z of [145, 98, 52, -12]) if (onWalkway(side * 14.2, z, 1)) lanterns(s, side * 14.2, z, 1.63, 7)
      barrel(s, side * 12.35, -11, side > 0 ? 0xb561b4 : 0xe17e57, true)
    }
  }
  if (theme === 3) {
    temple(s, 23.5, course.startZ - 38, 1.04)
    temple(s, -59, -44, 1.04)
    for (const z of [course.startZ - 13, course.startZ - 23, 98, 67, 37]) {
      const x = z % 2 === 0 ? -10.3 : 10.3
      if (onWalkway(x, z, 1.42)) stall(s, x, z, 2.32, 2.74, z % 2 ? 0x2a9d85 : 0xdc6556)
    }
    for (const [x, z] of [[-10.04, 22.4], [10.04, 15.6], [-10.04, -.5], [10.04, 34.1]]) {
      if (onWalkway(x, z, 1.14)) stall(s, x, z, 1.94, 2.15, x > 0 ? 0xde7660 : 0x43b397)
    }
    for (const [x, z] of [[-5.5, 114], [5.5, 78]]) {
      for (const [i, dz] of [-3.65, 0, 3.65].entries()) {
        stall(s, x, z + dz, 6, 3.48, i % 2 ? 0x299476 : 0xde7155, true)
      }
      barrier(s, x, z + 6.07, x < 0 ? .24 : -.24)
    }
    for (const z of [144, 132, 101]) {
      for (const side of [-1, 1]) {
        s.solid.box(side * 10.71, 3.38, z, .11, 6.40, .14, 0x6a6060)
          .box(side * 10.71, 6.40, z - 6.0, .034, .043, 12.0, 0x615967)
      }
      for (let i = -11; i <= 11; i++) {
        const x = i * .94, y = 5.42 + i * i * .0064
        s.solid.box(x, y + .29, z, .95, .045, .04, 0x625064)
          .box(x, y + .12, z, .57, .31, .10, [0xf19a44, 0xf36d6a, 0x50b9ac, 0xffd75f, 0x805baa][(i + 15) % 5])
          .box(x, y - .071, z, .35, .076, .09, 0xffca81)
      }
    }
  }
  if (theme === 4) {
    paris(s)
    for (const side of [-1, 1]) for (const end of [-1, 1]) {
      for (const x of [28, 37]) tree(s, side * x, end * 19, .82)
      const x = side * 34, z = end * 23
      const kiosk = new Boxes().box(0, .93, 0, 2.25, 1.85, 1.55, 0xd9b78f)
        .box(0, 1.20, .79, 1.61, .78, .09, 0x38546b)
        .box(0, 1.98, 0, 2.62, .37, 1.94, 0xa74643)
      letters(kiosk, 'CAFE', 0, 2.02, 1.0, .055, 0xffdfb2)
      prop(s, 'cafe kiosk', x, 0, z, kiosk, 1800)
    }
  }
  group.add(s.solid.mesh())
  const glow = s.glow.mesh()
  glow.material.dispose()
  group.add(new THREE.Mesh(glow.geometry, new THREE.MeshBasicMaterial({ vertexColors: true })))
  return s.targets
}
