import * as THREE from 'three'
import { Boxes, rng } from './art'

export function streets(group: THREE.Group, index: number) {
  const rand = rng(37491 + index * 3621)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 192
  const ctx = canvas.getContext('2d')!
  const pixels = ctx.createImageData(192, 192)
  for (let y = 0; y < 192; y++) for (let x = 0; x < 192; x++) {
    const j = (y * 192 + x) * 4
    const chip = rand()
    const m = Math.floor(Math.sin(x * .21 + y * .13) * 1.7 + rand() * 9 - 4 + (chip > .989 ? 15 : 0) - (chip < .027 ? 8 : 0))
    pixels.data.set([67 + m, 76 + m, 90 + m, 255], j)
  }
  ctx.putImageData(pixels, 0, 0)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.repeat.set(15, 15)
  texture.magFilter = THREE.NearestFilter
  texture.minFilter = THREE.NearestMipmapLinearFilter
  texture.anisotropy = 4
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(192, 192), new THREE.MeshLambertMaterial({ map: texture }))
  plane.rotation.x = -Math.PI / 2
  plane.receiveShadow = true
  group.add(plane)

  const marks = new Boxes()
  const pavement = new Boxes()
  const white = 0xece9dc, yellow = 0xffc34f
  for (let axis = 0; axis < 2; axis++) {
    function paint(a: number, b: number, w: number, d: number, color: number, y = .009) {
      if (axis === 0) marks.box(a, y, b, w, .011, d, color)
      else marks.box(b, y, a, d, .011, w, color)
    }
    for (const sign of [-1, 1]) {
      for (const offset of [-.12, .12]) paint(offset, sign * 53.1, .10, 82.5, yellow)
      for (let i = 14; i < 93; i += 6.1) for (const offset of [-3.6, 3.6]) {
        paint(offset, sign * i, .115, 2.7, white)
      }
      for (let i = -7; i <= 7; i++) {
        paint(i * .89, sign * 8.52, .52, 2.17, white)
        if (i % 3 === 0) paint(i * .89 + .13, sign * 8.98, .18, .055, 0xd6d4ce, .017)
      }
      paint((axis === 0 ? sign : -sign) * 3.68, sign * 10.58, 6.92, .35, white)
      for (const edge of [-1, 1]) {
        paint(edge * 6.98, sign * 12.1, .095, 3.8, 0xbec6c7)
        for (const dist of [13.3, 28.1, 50.7]) {
          paint(edge * 6.86, sign * dist, .54, .79, 0x2a3440, .015)
          for (let j = -3; j <= 3; j++) paint(edge * 6.86, sign * dist + j * .095, .43, .035, 0x64747d, .024)
        }
      }
      for (let j = 0; j < 20; j++) {
        const a = (rand() - .5) * 12, b = sign * (14 + rand() * 73)
        paint(a, b, rand() * .9 + .08, rand() * .13 + .04, j % 2 === 0 ? 0x4a5360 : 0x424b5a, .004)
      }
      const skid = sign * 1.8
      for (let j = 0; j < 7; j++) {
        const a = skid + Math.sin(j * .35) * .44
        for (const x of [-.74, .74]) {
          paint(a + x, sign * (11.7 + j * .7), .088 + (j % 3) * .017, .68, j % 3 === 0 ? 0x424a57 : 0x3c4552, .005)
        }
      }
      if (axis === 0) {
        for (const x of [1.8, 5.4]) {
          const a = x * sign, b = sign * 15.65
          paint(a, b, .15, .87, white, .009)
          for (let j = 0; j < 6; j++) paint(a, b - sign * (.46 + j * .072), .57 - .083 * j, .075, white)
        }
      }
    }
  }
  for (const side of [-1, 1]) for (const end of [-1, 1]) {
    pavement.box(side * 52.6, -.12, end * 52.6, 90.8, .68, 90.8, 0xb9b5aa)
    for (let i = 0; i < 37; i++) {
      const near = 8.34 + i * 2.39
      const tint = [0xc9c7bc, 0xc1c1b8, 0xc6c3b9, 0xcecbbb, 0xc7c6bd][Math.floor(rand() * 5)]
      pavement.box(side * 9.47, .216, end * near, 4.04, .026, 2.35, tint)
      if (i > 1) pavement.box(end * near, .216, side * 9.47, 2.35, .026, 4.04, tint)
      const curb = i === 0 || i === 1 || (i >= 8 && i <= 10) ? 0xf1b348 : 0xded7bf
      pavement.box(side * 7.26, .146, end * near, .20, .30, 2.35, curb)
        .box(end * near, .146, side * 7.26, 2.35, .30, .20, curb)
      if (i < 12 || i % 2 === 0) {
        pavement.box(side * 8.31, .232, end * near, .034, .009, 2.31, 0xa5a6a1)
          .box(end * near, .232, side * 8.31, 2.31, .009, .034, 0xa5a6a1)
      }
    }
    const ramp = new Boxes()
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      const x = side * (7.52 + i * .22), z = end * (7.52 + j * .22)
      ramp.box(x, .244, z, .20, .032, .20, i + j > 4 ? 0xe2aa4e : 0xe7b85a)
        .box(x, .269, z, .056, .024, .056, 0xf4d280)
    }
    const detail = ramp.mesh()
    detail.castShadow = false
    group.add(detail)
  }
  const lines = marks.mesh()
  lines.castShadow = false
  group.add(lines, pavement.mesh())
}
