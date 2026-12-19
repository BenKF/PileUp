import * as THREE from 'three'
import { Boxes, Geometry, linear, rng } from './art'
import { courses, pavements } from './courses'
import { traffic } from './traffic'

const white = 0xece9dc, yellow = 0xffc34f

class Paint {
  private readonly geometry = new Geometry()

  line(x0: number, z0: number, x1: number, z1: number, width: number, color = white, y = .014) {
    const dx = x1 - x0, dz = z1 - z0, length = Math.hypot(dx, dz)
    if (!length) return
    this.geometry.quad((x0 + x1) / 2, y, (z0 + z1) / 2, [0, 1, 0],
      [dx / length, 0, dz / length], [dz / length, 0, -dx / length], length / 2, width / 2, linear(color))
  }

  arrow(x: number, z: number, angle = 0, color = white) {
    const at = (u: number, v: number) => [x + Math.cos(angle) * u - Math.sin(angle) * v, z + Math.sin(angle) * u + Math.cos(angle) * v] as const
    this.line(...at(0, 1.15), ...at(0, -.57), .19, color)
    for (const side of [-1, 1]) this.line(...at(side * .43, -.20), ...at(0, -.80), .22, color)
  }

  mesh() {
    const mesh = new THREE.Mesh(this.geometry.finish(), new THREE.MeshLambertMaterial({ vertexColors: true }))
    mesh.receiveShadow = true
    return mesh
  }
}

function asphalt(group: THREE.Group, index: number) {
  const random = rng(37491 + index * 3621)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 192
  const ctx = canvas.getContext('2d')!
  const data = ctx.createImageData(192, 192)
  const colors = [[66, 75, 89], [75, 74, 78], [49, 57, 78], [70, 82, 86], [78, 79, 82]]
  const base = colors[index]
  for (let i = 0; i < data.data.length; i += 4) {
    const chip = random()
    const d = (random() - .5) * 12 + (chip > .989 ? 15 : chip < .027 ? -8 : 0)
    data.data[i] = base[0] + d
    data.data[i + 1] = base[1] + d
    data.data[i + 2] = base[2] + d
    data.data[i + 3] = 255
  }
  ctx.putImageData(data, 0, 0)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  const south = courses[index].startZ + 28
  texture.repeat.set(20, (south + 110) / 12)
  texture.magFilter = THREE.NearestFilter
  texture.minFilter = THREE.NearestMipmapLinearFilter
  texture.anisotropy = 4
  const road = new THREE.Mesh(new THREE.PlaneGeometry(240, south + 110), new THREE.MeshLambertMaterial({ map: texture }))
  road.rotation.x = -Math.PI / 2
  road.position.z = (south - 110) / 2
  road.receiveShadow = true
  group.add(road)
}

function walkways(group: THREE.Group, index: number) {
  const paving = new Boxes()
  const trim = [0xcec9b9, 0xbcbbb0, 0x8991ac, 0xe7cfae, 0xc8beb1][index]
  const base = [0xbab7a9, 0x9c9e9b, 0x828ba1, 0xc6b5a0, 0xc0b5aa][index]
  for (const { x0, x1, z0, z1 } of pavements(index)) {
    const side = x0 < 0 ? -1 : 1, edge = side < 0 ? x1 : x0
    const width = x1 - x0, length = z1 - z0, z = (z0 + z1) / 2
    paving.box((x0 + x1) / 2, .09, z, width, .238, length, base)
    paving.box(edge + side * 1.66, .208, z, 3.31, .025, length, trim)
    for (let s = z0 + .13; s < z1; s += 2.45) {
      const d = Math.min(2.40, z1 - s)
      const accent = (s - z0 < 3.1 || z1 - s < 3.1) && index !== 4
      paving.box(edge + side * .12, .142, s + d / 2, .23, .29, d, accent ? 0xeeb458 : trim)
      paving.box(edge + side * 1.70, .226, s, 3.06, .008, .024, base)
      if (Math.floor(s / 2.45) % 7 === 0) {
        paving.box(edge - side * .20, .013, s, .34, .023, .63, 0x343e49)
        for (let j = -2; j <= 2; j++) paving.box(edge - side * .20, .029, s + j * .10, .25, .012, .030, 0x738087)
      }
    }
  }
  const mesh = paving.mesh()
  mesh.castShadow = false
  group.add(mesh)
}

export function streets(group: THREE.Group, index: number) {
  asphalt(group, index)
  walkways(group, index)
  const { half, bands, ramps, startZ } = courses[index]
  const marks = new Paint()
  const authored = traffic(index)
  const south = startZ + 24, north = index === 1 ? -10.8 : -94
  const divider = index === 0 ? yellow : index === 2 ? 0xf1b463 : index === 3 ? 0xffcc52 : white
  const groundBands = bands.filter(b => b.deck === undefined)
  const blocked = (x: number): [number, number][] => [
    ...(index === 4 ? [[-28, 28]] as [number, number][] : groundBands.map(b => [b.z - b.half - 2.25, b.z + b.half + 2.25] as [number, number])),
    ...ramps.filter(r => Math.abs(x - r.x) <= r.width / 2 + .12).map(r => [r.far - .15, r.near + .15] as [number, number]),
    ...(Math.abs(x) < 2.65 && index === 1 ? [[27, 93]] as [number, number][] : []),
    ...(Math.abs(x) < 1.4 && index === 4 ? [[74, 143]] as [number, number][] : []),
  ].sort((a, b) => a[0] - b[0])
  const lane = (x: number, z0: number, z1: number, width: number, color = white) => {
    let z = z0
    for (const [a, b] of blocked(x)) {
      if (a > z) marks.line(x, z, x, Math.min(a, z1), width, color)
      z = Math.max(z, b)
      if (z >= z1) return
    }
    if (z < z1) marks.line(x, z, x, z1, width, color)
  }
  const hasObstruction = (x: number, z: number, buffer = 0) =>
    (index === 1 && Math.abs(x) < 2.73 && z + buffer >= 27 && z - buffer <= 93) ||
    ramps.some(r => Math.abs(x - r.x) < r.width / 2 + .28 && z + buffer >= r.far && z - buffer <= r.near)
  for (const side of [-1, 1]) lane(side * (half - .34), north, south, .14)
  if (index === 0 || index === 3) for (const x of [-.13, .13]) lane(x, north, south, .105, divider)
  else for (let z = north; z < south - 3; z += 6) lane(0, z, z + 3.7, .14, divider)
  for (const side of [-1, 1]) {
    for (const x of index === 1 ? [4.8, 9.6] : index === 3 ? [4.25] : [half / 2.5, half / 1.43]) {
      for (let z = north; z < south - 3; z += 6.5) lane(side * x, z, z + 2.9, .13)
    }
  }
  for (const b of groundBands) {
    if (index === 4) break
    for (const end of [-1, 1]) {
      const z = b.z + end * (b.half + 1.0)
      if (z < north) continue
      for (let x = -half + .65; x < half - .25; x += .95) if (!hasObstruction(x, z, .8)) marks.line(x, z - .8, x, z + .8, .50)
      const edge = end * half
      const stop = z + end * 1.37
      for (let x = .23; x < Math.abs(edge) - .38; x += .29) {
        if (!hasObstruction(end * (x + .145), stop, .14)) marks.line(end * x, stop, end * (x + .29), stop, .28)
      }
      for (const x of end > 0 ? [half * -.32, half * .32] : [-half * .34, half * .34]) {
        if (!blocked(x).some(([a, e]) => z + end * 4.8 > a && z + end * 4.8 < e)) marks.arrow(x, z + end * 4.8, end > 0 ? 0 : Math.PI)
      }
    }
    for (const side of [-1, 1]) {
      if (b.side === (side < 0 ? 'right' : 'left')) continue
      for (let z = b.z - b.half + .65; z < b.z + b.half - .4; z += .90) marks.line(side * (half + .7), z, side * (half + 2.55), z, .49)
      for (let x = half + 6; x < 95; x += 6) marks.line(side * x, b.z, side * (x + 2.9), b.z, .13, divider)
      for (const end of [-1, 1]) marks.line(side * (half + 3.0), b.z + b.half * end, side * 105, b.z + b.half * end, .13)
    }
  }
  for (const p of authored.parked) {
    if (p.z < startZ - 36) continue
    const length = p.kind === 'truck' ? 5.45 : p.kind === 'van' ? 3.12 : p.kind === 'tuktuk' ? 1.98 : 2.92
    const width = p.kind === 'truck' ? 1.62 : p.kind === 'tuktuk' ? 1 : 1.24
    const inner = p.x - Math.sign(p.x) * width
    marks.line(inner, p.z - length, inner, p.z + length, .11, 0xbccbce)
    for (const end of [-1, 1]) marks.line(inner, p.z + end * length, p.x + Math.sign(p.x) * (width - .08), p.z + end * length, .13, 0xbccbce)
  }
  for (const r of ramps) {
    marks.arrow(r.x, r.near + 4.2, 0, yellow)
    marks.arrow(r.x, r.near + 8.4, 0, yellow)
  }
  if (index === 1) {
    for (const side of [-1, 1]) marks.arrow(side * 5.2, 97, side * .42, yellow)
  }
  if (index === 3) {
    marks.arrow(3.2, 124, .33, 0x8cf8e8); marks.arrow(-3.2, 88, -.33, 0x8cf8e8)
    const flows = [...new Set(authored.trips.map(t => t.flow))].slice(0, 2)
    for (const flow of flows) {
      const a = new THREE.Vector3(), b = new THREE.Vector3()
      for (let d = 8; d < flow.length - 8; d += 6) {
        flow.point(d, a); flow.point(d + 1.4, b)
        marks.line(a.x, a.z, b.x, b.z, .10, 0x9cb7b1)
      }
    }
  }
  if (index === 4) {
    const plaza = new Paint()
    for (const side of [-1, 1]) for (const end of [-1, 1]) {
      for (let x = 18; x < 105; x += 1.5) {
        const radiusEdge = Math.sqrt(Math.max(0, 26.25 ** 2 - x ** 2))
        const spokesEdge = Math.min(27.6, Math.max(3.1 * Math.cos(.29) + x * Math.tan(.29), 6.1))
        const z = Math.max(radiusEdge, spokesEdge)
        if (z < 27.6) plaza.line(side * x, end * z, side * x, end * 27.6, 1.50, 0x938a7e, .047)
      }
    }
    group.add(plaza.mesh())
    for (const r of [10.0, 14.95, 20.0, 25.95]) {
      for (let i = 0; i < 64; i++) {
        const a = i * Math.PI / 32, b = a + Math.PI / 32 * (r === 10 ? 1 : .65)
        marks.line(Math.sin(a) * r, Math.cos(a) * r, Math.sin(b) * r, Math.cos(b) * r, r < 11 ? .21 : .12, white, .046)
      }
    }
    for (const side of [-1, 1]) for (const angle of [-.29, 0, .29]) {
      for (let d = 28; d < (angle === 0 ? 114 : 82); d += 5) {
        const a = Math.cos(angle), b = Math.sin(angle)
        marks.line(side * d * a, d * b, side * (d + 2.65) * a, (d + 2.65) * b, .16)
      }
    }
    marks.arrow(-5, 32, -.38)
    marks.arrow(5, 32, .38)
  }
  group.add(marks.mesh())
}
