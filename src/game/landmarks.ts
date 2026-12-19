import * as THREE from 'three'
import { Boxes, faces, Geometry, letters, linear } from './art'
import type { Neighborhood } from './buildings'
import type { Target } from './city'
import { courses } from './courses'

type Point = readonly [number, number, number]

class Frame {
  private readonly geometry = new Geometry()

  beam(from: Point, to: Point, width: number, color: number) {
    const x = new THREE.Vector3(to[0] - from[0], to[1] - from[1], to[2] - from[2])
    const length = x.length()
    x.normalize()
    const z = x.clone().cross(Math.abs(x.y) > .9 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0)).normalize()
    const y = z.clone().cross(x)
    const c = new THREE.Vector3(...from).lerp(new THREE.Vector3(...to), .5)
    const basis = (a: Point) => new THREE.Vector3().addScaledVector(x, a[0]).addScaledVector(y, a[1]).addScaledVector(z, a[2]).toArray()
    const extent = (a: Point) => (Math.abs(a[0]) * length + (Math.abs(a[1]) + Math.abs(a[2])) * width) * .5
    for (const face of faces) {
      const n = basis(face.n)
      const p = c.clone().addScaledVector(new THREE.Vector3(...n), extent(face.n))
      this.geometry.quad(p.x, p.y, p.z, n, basis(face.u), basis(face.v), extent(face.u), extent(face.v), linear(color))
    }
    return this
  }

  mesh() {
    const mesh = new THREE.Mesh(this.geometry.finish(), new THREE.MeshLambertMaterial({ vertexColors: true }))
    mesh.castShadow = mesh.receiveShadow = true
    return mesh
  }
}

export function blocker(s: Neighborhood, x: number, y: number, z: number, w: number, h: number, d: number, kind = 'building') {
  const center = new THREE.Vector3(x, y, z)
  const obj = new THREE.Group()
  obj.position.copy(center)
  s.group.add(obj)
  const target: Target = { kind, obj, center, size: new THREE.Vector3(w, h, d), fixed: true, value: 0 }
  s.targets.push(target)
  return target
}

function disk(s: Neighborhood, x: number, z: number, radius: number, y: number, height: number, color: number) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, 48),
    new THREE.MeshLambertMaterial({ color }))
  mesh.position.set(x, y, z)
  mesh.receiveShadow = true
  s.group.add(mesh)
}

export function newYork(s: Neighborhood) {
  const b = s.solid, z = -101
  for (const [size, depth, bottom, height, color] of [
    [23, 15, 0, 27, 0x9d9fa1], [16, 13, 27, 14, 0x9caaa8], [11, 10, 41, 13, 0xb9bcb0],
    [7.6, 7.8, 54, 9, 0xacb8b7], [4.0, 4.4, 63, 4.4, 0xd4d4bb],
  ]) {
    b.box(4, bottom + height / 2, z, size, height, depth, color)
      .box(4, bottom + height - .1, z, size + .52, .42, depth + .49, 0xc5c8bc)
    for (let yy = bottom + 2.2; yy < bottom + height - .7; yy += 2.4) for (let x = -size / 2 + 1.5; x < size / 2 - .9; x += 2.0) {
      b.box(4 + x, yy, z + depth / 2 + .032, .92, 1.42, .10, 0x668da7)
        .box(4 + x, yy + .48, z + depth / 2 + .089, .78, .230, .05, 0x9db9c6)
    }
  }
  b.box(4, 71.6, z, .8, 8.4, .82, 0xc7d3d2).box(4, 76.1, z, .48, 3.2, .49, 0x9fb9c4)
    .box(4, 78.1, z, .92, .57, .91, 0xf1c674)
  blocker(s, 4, 13.5, z, 23, 27, 15)
}

function container(s: Neighborhood, x: number, y: number, z: number, w: number, h: number, d: number, color: number) {
  const b = s.solid
  b.box(x, y, z, w, h, d, color).box(x, y + h / 2 + .045, z, w + .16, .12, d + .14, color)
  for (const side of [-1, 1]) {
    b.box(x + side * w / 2, y + h * .43, z, .11, .13, d + .10, 0xa09180)
    for (let a = -d / 2 + .35; a < d / 2 - .2; a += .58) b.box(x + side * (w / 2 + .025), y, z + a, .13, h - .18, .09, 0x666472)
    for (let a = -w / 2 + .26; a < w / 2; a += .45) b.box(x + a, y, z + side * (d / 2 + .023), .08, h - .19, .09, 0x736875)
  }
  for (const a of [-1, 1]) for (const e of [-1, 1]) b.box(x + a * (w / 2 - .075), y, z + e * (d / 2 - .04), .18, h + .10, .18, 0xc2b8a0)
  blocker(s, x, y, z, w, h, d, 'container')
}

export function port(s: Neighborhood) {
  const b = s.solid, colors = [0xce593d, 0x277d8b, 0xce9d4d, 0x5a7292, 0x9b514c]
  for (let i = 0; i < 6; i++) {
    const z = 32.5 + i * 11
    container(s, 0, 1.28, z, 5.20, 2.56, 10.78, colors[i % 5])
    if (i === 1 || i === 4) container(s, -.33, 3.24, z - .9, 4.21, 1.34, 8.46, colors[(i + 2) % 5])
    for (const side of [-1, 1]) {
      for (let strip = -4; strip <= 4; strip++) {
        b.box(side * 2.658, .46, z + strip * 1.145, .09, .43, 1.11, strip % 2 === 0 ? 0xe95338 : 0xffe9ce)
      }
    }
  }
  for (let i = -5; i <= 5; i++) {
    b.box(i * .433, .68, 93.05, .426, 1.11, .18, i % 2 ? 0xce4f3f : 0xffe5bc)
  }
  b.box(0, 1.86, 93.05, 4.6, .64, .22, 0x2b3d47)
  letters(b, 'PORT  DOCK', 0, 1.86, 93.18, .066, 0xffe991)
  for (const side of [-1, 1]) {
    for (const [i, z] of [165, 133, 99, 65, 38].entries()) {
      if (side < 0 && z === 38) continue
      const x = side * (27 + (i % 2) * 3), w = 17 + s.rand() * 4, d = 19 + s.rand() * 5
      const y = 6.2 + (i % 3) * .65, c = colors[(i + (side > 0 ? 1 : 3)) % colors.length]
      b.box(x, y / 2 + .23, z, w, y, d, c)
        .box(x, y + .24, z, w + .68, .29, d + .75, 0x99a5a6)
      for (let step = 0; step < 5; step++) b.box(x, y + .43 + step * .26, z, w + .48 - step * 2.19, .29, d + .43, 0x66747a)
      for (let u = -w / 2 + .4; u < w / 2; u += .40) b.box(x + u, y / 2 + .26, z + d / 2 + .019, .08, y, .085, c)
      const face = x - side * (w / 2 + .10)
      for (const offset of [-d * .29, 0, d * .29]) {
        b.box(face, 2.24, z + offset, .21, 4.05, 4.87, 0x424e58)
        for (let n = 0; n < 9; n++) b.box(face - side * .14, .47 + n * .43, z + offset, .15, .105, 4.6, 0x788389)
        b.box(face - side * .16, 4.68, z + offset, .36, .20, 4.9, 0xffb54d)
      }
      const sign = i % 2 === (side > 0 ? 0 : 1) ? 'PORT' : 'DOCK'
      b.box(x, y - 1.08, z + d / 2 + .14, 8.2, 1.68, .35, 0x28414e)
      letters(b, sign, x, y - 1.08, z + d / 2 + .34, .214, 0xfde9ad)
      letters(b, sign, face - side * .24, y - .98, z, .20, 0xffe1a6, side < 0 ? 1 : 3)
      blocker(s, x, y / 2 + .23, z, w, y, d)
    }
    for (const [i, z] of [150, 118, 85, 49, 18].entries()) {
      const x = side * 19.1
      if (side > 0 && z === 18) continue
      container(s, x, 1.42, z, 3.16, 2.38, 7.50, colors[i % colors.length])
      if ((i + side) % 2 === 0) container(s, x, 3.82, z - .38, 3.10, 2.38, 6.85, colors[(i + 2) % colors.length])
    }
  }
  const water = new Boxes()
  water.box(0, .030, -61, 240, .043, 99.7, 0x468994)
  for (let i = 0; i < 125; i++) {
    const x = (s.rand() - .5) * 236, z = -12 - s.rand() * 97
    water.box(x, .059, z, 1.7 + s.rand() * 7, .015, .12 + s.rand() * .28, i % 4 ? 0x539aa3 : 0x749da4)
  }
  const surface = water.mesh()
  surface.castShadow = false
  s.group.add(surface)
  const cranes = new Frame()
  for (const [i, [x, z]] of [[-48, -19], [-26, -25], [26, -19], [53, -25], [-43, 111], [45, 80]].entries()) {
    const h = 23 + i % 3 * 3, c = i % 2 ? 0x44738a : 0xaf5542
    if (z < 0) b.box(x, .19, z, 15, .33, 21, 0xa3a099)
    for (const side of [-1, 1]) for (const end of [-1, 1]) {
      cranes.beam([x + side * 5.7, .29, z + end * 2.7], [x + side * 3.7, h - 6, z + end * 2.7], .72, c)
        .beam([x + side * 3.7, h - 6, z + end * 2.7], [x + side * 3.7, h, z + end * 2.7], .55, c)
      b.box(x + side * 5.7, .36, z + end * 2.7, 1.5, .53, 1.48, 0x4e6068)
      if (z > 0) blocker(s, x + side * 5.7, h * .34, z + end * 2.7, 1.47, h * .66, 1.45, 'crane pier')
    }
    for (const end of [-1, 1]) {
      const zz = z + end * 2.7
      cranes.beam([x - 8, h - 5, zz], [x + 5.4, h - 5, zz], .48, c)
        .beam([x - 4, h, zz], [x + 4, h, zz], .53, c)
        .beam([x + 4, h - 1, zz], [x + 8, h, z - 14], .37, c)
        .beam([x - 3, h - 5, zz], [x + 6.6, h - 3.7, z - 16], .52, c)
    }
    cranes.beam([x + 7, h - 3, z - 14], [x + 7, h - 13.1, z - 14], .11, 0x2e394a)
    b.box(x + 7, h - 13.1, z - 14, 1.35, .24, .41, 0xe5b04d)
  }
  s.group.add(cranes.mesh())
  for (const [i, x] of [-25, 34].entries()) {
    const z = -47 - i * 13
    b.box(x, .95, z, 40, 2.1, 9.5, 0x753f3e)
      .box(x, 2.05, z, 43, 1.3, 8.55, 0x344e65)
      .box(x + 20, 1.83, z, 4.3, 1.8, 6.6, 0x3f5267)
      .box(x + 22.5, 2.06, z, 2.7, 1.68, 4.1, 0x475968)
      .box(x - 14, 3.84, z, 6.6, 2.61, 6.4, 0xe7d6ac)
      .box(x - 14, 5.48, z, 5.88, .61, 6.32, 0x6b8390)
      .box(x - 13, 6.45, z, 1.29, 2.1, 1.12, 0xe49c50)
    for (let j = 0; j < 5; j++) for (let row = 0; row <= (j % 2); row++) {
      b.box(x + (j - 1.0) * 5.04, 3.15 + row * 1.28, z, 4.92, 1.19, 7.1, colors[(i + j + row) % 5])
    }
  }
  b.box(0, .54, -10.94, 214, 1.06, .76, 0xbeb7a9)
  for (let x = -105; x < 107; x += 2.4) {
    b.box(x, .88, -10.55, 1.47, .25, .11, 0xf1b251)
    b.box(x, 1.15, -11.08, 2.4, .14, .16, Math.floor((x + 105) / 2.41) % 2 ? 0xe75745 : 0xf9e7cf)
  }
  for (const side of [-1, 1]) for (const z of [50, 86, 119, 151]) {
    for (let i = -4; i <= 4; i++) b.box(side * 16.11, .55, z + i * .56, .17, .13, .56, i % 2 ? 0xefddd0 : 0xd44b39)
    for (const end of [-1, 1]) b.box(side * 16.11, .30, z + end * 2.51, .18, .59, .17, 0x6b6d70)
    blocker(s, side * 16.11, .33, z, .17, .62, 5.04, 'dock rail')
  }
  blocker(s, 0, .54, -10.94, 214, 1.06, .76, 'quay')
}

export function flyover(s: Neighborhood) {
  const group = new THREE.Group()
  group.name = 'flyover'
  const deck = new Boxes(), glow = new Boxes()
  const band = courses[2].bands[0]
  const y = band.deck!, span = 196, w = band.half * 2
  deck.box(0, y - .275, 0, span, .55, w, 0x515b74)
    .box(0, y - .70, 0, span, .35, w - 1.2, 0x3e4965)
    .box(0, y - .925, 0, span, .15, w - 3, 0x536079)
  blocker(s, 0, y - .275, band.half + .045, span, .55, .12, 'flyover beam')
  for (const side of [-1, 1]) for (const end of [-1, 1]) {
    blocker(s, side * 55, y + .30, end * band.half, 86, .68, .32, 'flyover rail')
  }
  for (const z of [-2, 2]) for (let x = -95; x < 95; x += 6.4) deck.box(x, y + .012, z, 3.2, .022, .13, 0xdce5ed)
  for (const side of [-1, 1]) {
    for (const z of [-band.half, band.half]) {
      deck.box(side * 55, y + .22, z, 86, .63, .32, 0x969eb4)
        .box(side * 55, y + .62, z, 86, .15, .20, 0x66778f)
      glow.box(side * 55, y - .13, z + Math.sign(z) * .18, 86, .096, .045, 0x64d7f6)
      for (let x = 12.9; x < 96; x += 4.8) {
        deck.box(side * x, y + .39, z, .27, .76, .31, 0x7e89a0)
        glow.box(side * x, y + .13, z + Math.sign(z) * .18, .82, .12, .07, 0x79eeff)
      }
    }
    for (const x of [14.7, 35.6, 59.8, 83.6]) {
      deck.box(side * x, 2.31, 0, 1.35, 4.64, 6.15, 0x858ba1)
        .box(side * x, 4.45, 0, 2.85, .68, 8.85, 0xa1a3b0)
      blocker(s, side * x, 2.31, 0, 1.35, 4.64, 6.15, 'flyover pier')
    }
  }
  for (const side of [-1, 1]) {
    deck.box(side * 18.6, y + 2.93, band.half, 8.55, 1.27, .28, 0x155671)
    letters(glow, side > 0 ? 'SKYWAY' : 'METRO', side * 18.6, y + 2.93, band.half + .17, .146, 0xd2fff4)
    for (const x of [15.2, 22]) deck.box(x * side, y + 1.52, band.half, .14, 2.50, .18, 0x7587a4)
  }
  const lit = glow.mesh()
  lit.material.dispose()
  group.add(deck.mesh(), new THREE.Mesh(lit.geometry, new THREE.MeshBasicMaterial({ vertexColors: true })))
  s.group.add(group)
}

export function tokyoTower(s: Neighborhood) {
  const frame = new Frame(), b = s.solid, cx = -12, cz = -85
  const y = [1, 9, 17, 28, 37, 45, 53, 59, 65]
  const r = [8.5, 6.8, 5.4, 4.14, 3.21, 2.49, 1.80, 1.24, .59]
  for (const side of [-1, 1]) for (const end of [-1, 1]) {
    b.box(cx + side * r[0], .66, cz + end * r[0], 2.45, 1.32, 2.48, 0x9a99a3)
    blocker(s, cx + side * r[0], .66, cz + end * r[0], 2.45, 1.32, 2.48, 'monument')
  }
  for (let i = 0; i < y.length - 1; i++) {
    const c = i < 2 || i === 4 || i >= 6 ? 0xe24e4b : 0xf9dbc5
    for (const side of [-1, 1]) for (const end of [-1, 1]) {
      const from = [cx + side * r[i], y[i], cz + end * r[i]] as const
      frame.beam(from, [cx + side * r[i + 1], y[i + 1], cz + end * r[i + 1]], 1.12 - i * .10, c)
      frame.beam(from, [cx - side * r[i + 1], y[i + 1], cz + end * r[i + 1]], .29, c)
      frame.beam(from, [cx + side * r[i + 1], y[i + 1], cz - end * r[i + 1]], .29, c)
      frame.beam(from, [cx - side * r[i], y[i], cz + end * r[i]], .35, c)
    }
  }
  b.box(cx, 29, cz, 11.2, 3.3, 11.1, 0xdae0df).box(cx, 29.2, cz, 11.5, 1.75, 11.45, 0x3b5875)
    .box(cx, 47, cz, 6.2, 2.2, 6.2, 0xf4c4a7).box(cx, 67, cz, .84, 5.3, .87, 0xc44446)
  s.glow.box(cx, 69.9, cz, .77, .5, .72, 0xff735d)
    .box(cx, 29.6, cz + 5.76, 10.90, .30, .094, 0xffb293)
    .box(cx, 47.35, cz + 3.14, 5.91, .22, .08, 0xffbe83)
  for (const [i, h] of y.entries()) {
    for (const side of [-1, 1]) s.glow.box(cx + side * r[i], h, cz + r[i] + .12, .66, .47, .41, 0xff826a)
  }
  s.group.add(frame.mesh())
}

export function temple(s: Neighborhood, x: number, z: number, scale: number) {
  const b = s.solid
  const p = (a: number, y: number, n: number, w: number, h: number, d: number, color: number) =>
    b.box(x + a * scale, y * scale + .23, z + n * scale, w * scale, h * scale, d * scale, color)
  p(0, .22, 0, 14.8, .44, 12.3, 0xe1b783)
  p(0, .67, -.23, 13.7, .52, 10.8, 0xf1cc93)
  p(0, 3.36, -.64, 11.9, 4.98, 8.40, 0xffdc99)
  p(0, 2.70, 3.62, 2.91, 4.25, .39, 0x9c3b36)
  for (const side of [-1, 1]) for (let i = 0; i < 3; i++) {
    p(side * (1.75 + i * 1.64), 3.25, 4.19, .35, 4.85, .37, 0xb65d39)
    p(side * (1.75 + i * 1.64), 1.00, 4.19, .58, .44, .60, 0xf1aa4b)
    p(side * (1.75 + i * 1.64), 5.15, 4.19, .53, .35, .61, 0xffd16d)
  }
  for (const [i, span] of [14.7, 11.5, 7.9].entries()) {
    const base = 5.85 + i * 2.15
    const d = 11.2 - i * 2.18
    p(0, base, -.2, span, .31, d, 0xe5923e)
    for (let row = 0; row < 8; row++) {
      const w = span - row * span / 8.5
      p(0, base + .22 + row * .238, -.22, w, .252, d - row * .07, row % 2 ? 0x207d64 : 0x268d68)
      for (const end of [-1, 1]) p(0, base + .27 + row * .239, -.24 + end * (d / 2 - row * .032), w + .28, .15, .37, row % 2 ? 0xdf6440 : 0xf1bb4d)
    }
    p(0, base + 2.18, -.25, .36, .45, d - .51, 0xf4b449)
  }
  for (let i = 0; i < 8; i++) p(0, 12.30 + i * .32, -1.66, 2.18 - i * .24, .34, 2.18 - i * .24, i % 2 ? 0xe4a54d : 0xf8c45d)
  p(0, 15.40, -1.66, .24, 1.44, .24, 0xfbc75d)
  blocker(s, x, 3.30 * scale, z, 13.6 * scale, 6.6 * scale, 10.35 * scale)
}

export function paris(s: Neighborhood) {
  const b = s.solid
  disk(s, 0, 0, 26.30, .018, .012, 0x50525a)
  disk(s, 0, 0, 9.3, .27, .54, 0xd8c5a4)
  disk(s, 0, 0, 8.95, .56, .12, 0x80a95c)
  disk(s, 0, 0, 6.35, .63, .14, 0xcab58f)
  for (let i = 0; i < 22; i++) {
    const angle = i * Math.PI * 2 / 22, x = 7.9 * Math.sin(angle), z = 7.9 * Math.cos(angle)
    b.box(x, .82, z, 1.69, .51, 1.42, i % 2 ? 0x72994e : 0x5b914d)
      .box(x, 1.11, z, 1.42, .48, 1.18, i % 2 ? 0x9eb063 : 0x80a640)
    for (let j = 0; j < 3; j++) b.box(x + (j - 1) * .34, 1.35, z + (j % 2) * .19, .20, .13, .23, j % 2 ? 0xf2db64 : 0xce6a63)
  }
  for (const side of [-1, 1]) {
    b.box(side * 3.57, 2.88, 0, 2.74, 4.55, 3.40, 0xd3b99a)
      .box(side * 3.57, 1.05, 0, 3.24, .69, 4.21, 0xe4ceb0)
      .box(side * 3.57, 4.75, 0, 2.97, .35, 3.70, 0xe8d2af)
      .box(side * 3.61, 3.20, 1.757, 1.85, 2.11, .13, 0xbba183)
      .box(side * 3.61, 3.20, 1.854, 1.58, 1.83, .113, 0xe4cbab)
    for (let y = 1.55; y < 5; y += .42) b.box(side * 4.86, y, 1.74, .36, .125, .18, 0xe5caaa)
    blocker(s, side * 3.57, 2.88, 0, 2.76, 4.55, 3.42, 'monument')
  }
  for (let step = 0; step < 6; step++) {
    const y = 4.75 + step * .28, hole = Math.sqrt(Math.max(0, 1 - ((step + 1) / 6) ** 2)) * 4.5
    const w = (9.93 - hole) / 2
    for (const side of [-1, 1]) b.box(side * (hole / 2 + w / 2), y, 0, w, .286, 3.62, step % 2 ? 0xe5caa9 : 0xd8bd9f)
  }
  b.box(0, 6.87, 0, 10.41, .94, 3.99, 0xddc6a7).box(0, 7.47, 0, 10.82, .26, 4.27, 0xf2dcbc)
    .box(0, 7.05, 2.02, 6.60, .68, .10, 0xc0a98b)
  letters(b, 'PARIS', 0, 7.05, 2.093, .075, 0x735e52)
  b.box(0, 8.30, .11, .13, 1.61, .13, 0x697379)
  for (const [i, c] of [0x315fab, 0xf8efd7, 0xd94941].entries()) b.box(.28 + i * .49, 8.62, .15 + i * .12, .50, .78, .12, c)
  blocker(s, 0, 6.17, 0, 9.94, 2.35, 3.63, 'monument')
  for (const [z, d, w] of [[0, 6.0, 16.6], [4.82, 3.4, 14.4], [-4.82, 3.4, 14.4], [7.47, 1.9, 7.2], [-7.47, 1.9, 7.2]]) {
    blocker(s, 0, .25, z, w, .52, d, 'island')
  }
  b.box(0, .25, 108.5, 2.60, .49, 69, 0xd1bca1).box(0, .51, 108.5, 2.31, .08, 68.75, 0x79975a)
  blocker(s, 0, .245, 108.5, 2.60, .49, 69, 'median')
  for (let z = 77; z <= 141; z += 6.2) {
    blocker(s, 0, 1.10, z, .24, 1.15, .24, 'median')
    b.box(0, 1.11, z, .26, 1.15, .26, 0x8e684b)
      .box(0, 2.16, z, 1.72, 1.53, 1.59, 0x77a34c)
      .box(-.17, 2.80, z, 1.28, .66, 1.34, 0x9db859)
      .box(-.39, 2.14, z + .17, 1.19, .96, 1.27, 0x87ac51)
    for (const side of [-1, 1]) for (let i = -2; i <= 2; i++) {
      b.box(side * .84, .65, z + i * .79, .31, .19, .53, 0x6b9a5a)
        .box(side * .86, .758, z + i * .79, .17, .07, .20, i % 2 === 0 ? 0xe47975 : 0xf3d278)
    }
  }
  const frame = new Frame(), z = -100
  const level = [0, 10, 19, 30, 38, 47, 55, 62, 69]
  const width = [15, 11.9, 8.6, 6.1, 4.72, 3.29, 2.03, 1.38, .58]
  const brass = 0x927d67, shadow = 0x685d55
  for (let i = 0; i < level.length - 1; i++) {
    for (const side of [-1, 1]) for (const end of [-1, 1]) {
      const a = [side * width[i], level[i], z + end * width[i] * .72] as const
      const d = [side * width[i + 1], level[i + 1], z + end * width[i + 1] * .72] as const
      frame.beam(a, d, Math.max(.42, 2.12 - i * .22), brass)
      frame.beam(a, [d[0], d[1], z - end * width[i + 1] * .72], .46, shadow)
      if (i > 0) frame.beam(a, [-d[0], d[1], d[2]], .47, brass)
      if (i > 0) frame.beam(a, [-a[0], a[1], a[2]], .53, brass)
      if (i === 0) {
        b.box(a[0], .73, a[2], 3.75, 1.46, 3.73, 0xbca991)
        blocker(s, a[0], .73, a[2], 3.75, 1.46, 3.73, 'monument')
      }
    }
  }
  for (const i of [2, 4, 7]) {
    const w = width[i] * 2 + 1.4
    b.box(0, level[i], z, w, 1.02, w * .74, brass)
      .box(0, level[i] + .64, z, w + .56, .29, w * .74 + .43, 0xa69173)
  }
  b.box(0, 71.8, z, .58, 5.1, .58, 0x887968).box(0, 74.4, z, .92, .27, .92, 0xf2bb6e)
  s.group.add(frame.mesh())
}
