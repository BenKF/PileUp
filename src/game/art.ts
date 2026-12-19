import * as THREE from 'three'

type Vec = readonly [number, number, number]

export const faces: readonly { n: Vec; u: Vec; v: Vec }[] = [
  { n: [1, 0, 0], u: [0, 1, 0], v: [0, 0, 1] },
  { n: [-1, 0, 0], u: [0, 1, 0], v: [0, 0, -1] },
  { n: [0, 1, 0], u: [0, 0, 1], v: [1, 0, 0] },
  { n: [0, -1, 0], u: [0, 0, 1], v: [-1, 0, 0] },
  { n: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0] },
  { n: [0, 0, -1], u: [-1, 0, 0], v: [0, 1, 0] },
]

const palette = new Map<number, THREE.Color>()
export function linear(color: number) {
  let rgb = palette.get(color)
  if (!rgb) {
    rgb = new THREE.Color(color)
    palette.set(color, rgb)
  }
  return rgb
}

export class Geometry {
  private positions: number[] = []
  private normals: number[] = []
  private colors: number[] = []
  private indices: number[] = []

  quad(x: number, y: number, z: number, n: Vec, u: Vec, v: Vec, hu: number, hv: number,
    color: THREE.Color, shade = 1, cornerShade?: readonly number[]) {
    const base = this.positions.length / 3
    for (let i = 0; i < 4; i++) {
      const a = i === 0 || i === 3 ? -hu : hu
      const b = i < 2 ? -hv : hv
      const s = shade * (cornerShade?.[i] ?? 1)
      this.positions.push(x + a * u[0] + b * v[0], y + a * u[1] + b * v[1], z + a * u[2] + b * v[2])
      this.normals.push(...n)
      this.colors.push(color.r * s, color.g * s, color.b * s)
    }
    this.indices.push(base, base + 1, base + 2, base, base + 2, base + 3)
  }

  finish() {
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3))
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3))
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3))
    geometry.setIndex(this.positions.length / 3 > 65535
      ? new THREE.Uint32BufferAttribute(this.indices, 1)
      : new THREE.Uint16BufferAttribute(this.indices, 1))
    geometry.computeBoundingBox()
    geometry.computeBoundingSphere()
    return geometry
  }
}

export class Boxes {
  private geometry = new Geometry()

  box(x: number, y: number, z: number, w: number, h: number, d: number, color: number): this {
    const rgb = linear(color)
    for (const { n, u, v } of faces) {
      const { abs } = Math
      this.geometry.quad(x + n[0] * w / 2, y + n[1] * h / 2, z + n[2] * d / 2, n, u, v,
        (abs(u[0]) * w + abs(u[1]) * h + abs(u[2]) * d) / 2,
        (abs(v[0]) * w + abs(v[1]) * h + abs(v[2]) * d) / 2, rgb)
    }
    return this
  }

  mesh() {
    const mesh = new THREE.Mesh(this.geometry.finish(), new THREE.MeshLambertMaterial({ vertexColors: true }))
    mesh.castShadow = mesh.receiveShadow = true
    return mesh
  }
}

export function hash(n: number) {
  n = Math.imul(n ^ (n >>> 16), 0x21f0aaad)
  n = Math.imul(n ^ (n >>> 15), 0x735a2d97)
  return ((n ^ (n >>> 15)) >>> 0) / 4294967296
}

export function rng(seed: number): () => number {
  let state = seed | 0
  return () => hash(state += 0x9e3779b9)
}

const glyphs: Record<string, string> = {
  A: '01110/11011/11011/11111/11011/11011/11011', B: '11110/11011/11011/11110/11011/11011/11110',
  C: '01111/11000/11000/11000/11000/11000/01111', D: '11110/11011/11011/11011/11011/11011/11110',
  E: '11111/11000/11000/11110/11000/11000/11111', F: '11111/11000/11000/11110/11000/11000/11000',
  G: '01111/11000/11000/11011/11011/11011/01111', H: '11011/11011/11011/11111/11011/11011/11011',
  I: '11111/00100/00100/00100/00100/00100/11111', J: '00111/00011/00011/00011/11011/11011/01110',
  K: '11011/11011/11110/11100/11110/11011/11011', L: '11000/11000/11000/11000/11000/11000/11111',
  M: '10001/11011/11111/10101/10001/10001/10001', N: '11001/11001/11101/11111/11011/11011/11001',
  O: '01110/11011/11011/11011/11011/11011/01110', P: '11110/11011/11011/11110/11000/11000/11000',
  Q: '01110/11011/11011/11011/11111/01110/00011', R: '11110/11011/11011/11110/11100/11010/11011',
  S: '01111/11000/11000/01110/00011/00011/11110', T: '11111/00100/00100/00100/00100/00100/00100',
  U: '11011/11011/11011/11011/11011/11011/01110', V: '11011/11011/11011/11011/11011/01010/00100',
  W: '10001/10001/10001/10101/11111/11011/10001', X: '11011/11011/01010/00100/01010/11011/11011',
  Y: '11011/11011/01010/00100/00100/00100/00100', Z: '11111/00011/00110/01100/11000/11000/11111',
  '0': '01110/11011/11011/11011/11011/11011/01110', '1': '00100/01100/00100/00100/00100/00100/01110',
  '2': '01110/11011/00011/00110/01100/11000/11111', '4': '11011/11011/11011/11111/00011/00011/00011',
  '5': '11111/11000/11000/11110/00011/11011/01110', '7': '11111/00011/00110/00110/01100/01100/01100',
}

export function letters(box: Boxes, text: string, x: number, y: number, z: number,
  pixel: number, color: number, facing: 0 | 1 | 2 | 3 = 0, relief = pixel * .28) {
  const origin = -(text.length * 6 - 1) / 2
  for (let i = 0; i < text.length; i++) {
    const rows = glyphs[text[i]]?.split('/')
    if (!rows) continue
    for (let row = 0; row < 7; row++) {
      for (let col = 0; col < 5;) {
        if (rows[row][col] !== '1') { col++; continue }
        let end = col + 1
        while (rows[row][end] === '1') end++
        const across = (origin + i * 6 + (col + end) / 2) * pixel
        const w = (end - col) * pixel
        const py = y + (3 - row) * pixel
        if (facing % 2 === 0) box.box(x + (facing === 0 ? across : -across), py, z, w, pixel, relief, color)
        else box.box(x, py, z + (facing === 3 ? across : -across), relief, pixel, w, color)
        col = end
      }
    }
  }
}

export type ShadowStyle = ReturnType<typeof shadowStyle>

export function shadowStyle() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const ctx = canvas.getContext('2d')!
  const gradient = ctx.createRadialGradient(32, 32, 3, 32, 32, 31)
  gradient.addColorStop(0, 'rgba(11,19,32,0.8)')
  gradient.addColorStop(.55, 'rgba(11,19,32,0.60)')
  gradient.addColorStop(1, 'rgba(11,19,32,0)')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, 64, 64)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  const material = new THREE.MeshBasicMaterial({ map: texture, transparent: true, opacity: .76, depthWrite: false })
  return { material, geometry: new THREE.PlaneGeometry(1, 1) }
}

export function contact(style: ShadowStyle, x: number, y: number, z: number, w: number, d: number) {
  const mesh = new THREE.Mesh(style.geometry, style.material)
  mesh.position.set(x, y, z)
  mesh.rotation.x = -Math.PI / 2
  mesh.scale.set(w, d, 1)
  return mesh
}

export function disposeMeshes(...roots: THREE.Object3D[]) {
  const geometries = new Set<THREE.BufferGeometry>()
  const materials = new Set<THREE.Material>()
  const textures = new Set<THREE.Texture>()
  for (const root of roots) root.traverse(obj => {
    if (!(obj instanceof THREE.Mesh)) return
    geometries.add(obj.geometry)
    for (const material of Array.isArray(obj.material) ? obj.material : [obj.material]) materials.add(material)
  })
  for (const material of materials) {
    for (const value of Object.values(material)) if (value instanceof THREE.Texture) textures.add(value)
    material.dispose()
  }
  for (const geometry of geometries) geometry.dispose()
  for (const texture of textures) texture.dispose()
}
