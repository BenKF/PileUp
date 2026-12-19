import * as THREE from 'three'
import { faces, Geometry, hash, linear } from './art'

export type Chip = { point: THREE.Vector3; color: number }

let queue = new Uint32Array(0)
let seen = new Uint8Array(0)

export class Voxels {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>
  readonly cells: Uint32Array
  private ownsGeometry = true
  private original?: { geometry: THREE.BufferGeometry; cells: Uint32Array; owned: boolean }

  constructor(readonly nx: number, readonly ny: number, readonly nz: number, readonly unit: number) {
    this.cells = new Uint32Array(nx * ny * nz)
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshLambertMaterial({ vertexColors: true }))
    this.mesh.castShadow = this.mesh.receiveShadow = true
  }

  box(x: number, y: number, z: number, w: number, h: number, d: number, color: number): this {
    const minX = Math.max(x, 0), maxX = Math.min(x + w, this.nx)
    if (maxX <= minX) return this
    for (let iz = Math.max(z, 0); iz < Math.min(z + d, this.nz); iz++) {
      for (let iy = Math.max(y, 0); iy < Math.min(y + h, this.ny); iy++) {
        const start = (iz * this.ny + iy) * this.nx
        this.cells.fill(color, start + minX, start + maxX)
      }
    }
    return this
  }

  private cell(x: number, y: number, z: number) {
    return x < 0 || x >= this.nx || y < 0 || y >= this.ny || z < 0 || z >= this.nz
      ? 0 : this.cells[(z * this.ny + y) * this.nx + x]
  }

  cloneIntact() {
    const clone = new Voxels(this.nx, this.ny, this.nz, this.unit)
    clone.cells.set(this.cells)
    clone.mesh.geometry.dispose()
    clone.mesh.material.dispose()
    clone.mesh.geometry = this.mesh.geometry
    clone.mesh.material = this.mesh.material
    clone.ownsGeometry = false
    return clone
  }

  rebuild(): void {
    const geometry = new Geometry()
    const half = this.unit / 2
    const ao = [1, 1, 1, 1]
    for (let z = 0; z < this.nz; z++) for (let y = 0; y < this.ny; y++) for (let x = 0; x < this.nx; x++) {
      const index = (z * this.ny + y) * this.nx + x
      const color = this.cells[index]
      if (!color) continue
      const cx = (x + .5 - this.nx / 2) * this.unit
      const cy = (y + .5 - this.ny / 2) * this.unit
      const cz = (z + .5 - this.nz / 2) * this.unit
      const shade = .96 + .08 * hash(index)
      for (const { n, u, v } of faces) {
        const qx = x + n[0], qy = y + n[1], qz = z + n[2]
        if (this.cell(qx, qy, qz)) continue
        for (let i = 0; i < 4; i++) {
          const a = i === 0 || i === 3 ? -1 : 1, b = i < 2 ? -1 : 1
          const ax = a * u[0], ay = a * u[1], az = a * u[2]
          const bx = b * v[0], by = b * v[1], bz = b * v[2]
          const sideA = !!this.cell(qx + ax, qy + ay, qz + az)
          const sideB = !!this.cell(qx + bx, qy + by, qz + bz)
          const tip = !!this.cell(qx + ax + bx, qy + ay + by, qz + az + bz)
          ao[i] = 1 - .105 * (sideA && sideB ? 3 : Number(sideA) + Number(sideB) + Number(tip))
        }
        geometry.quad(cx + n[0] * half, cy + n[1] * half, cz + n[2] * half, n, u, v, half, half, linear(color), shade, ao)
      }
    }
    if (this.ownsGeometry) this.mesh.geometry.dispose()
    this.mesh.geometry = geometry.finish()
    this.ownsGeometry = true
  }

  gouge(worldPoint: THREE.Vector3, radius: number, limit = 32): Chip[] {
    if (radius <= 0) return []
    this.mesh.updateWorldMatrix(true, false)
    const center = this.mesh.worldToLocal(worldPoint.clone()).divideScalar(this.unit)
      .add(new THREE.Vector3(this.nx / 2, this.ny / 2, this.nz / 2))
    const scale = this.mesh.getWorldScale(new THREE.Vector3())
    const bounds = [this.nx, this.ny, this.nz]
    const low = bounds.map((_, i) => Math.max(0, Math.floor(center.getComponent(i) - (radius * 1.13 / (this.unit * scale.getComponent(i))) - 1)))
    const high = bounds.map((n, i) => Math.min(n - 1, Math.ceil(center.getComponent(i) + (radius * 1.13 / (this.unit * scale.getComponent(i))) + 1)))
    const removed: number[] = []
    const chips: Chip[] = []
    let count = 0
    for (let z = low[2]; z <= high[2]; z++) for (let y = low[1]; y <= high[1]; y++) for (let x = low[0]; x <= high[0]; x++) {
      const index = (z * this.ny + y) * this.nx + x
      const color = this.cells[index]
      if (!color) continue
      const u = this.unit
      const distance = Math.hypot((x + .5 - center.x) * scale.x, (y + .5 - center.y) * scale.y, (z + .5 - center.z) * scale.z) * u
      if (distance > radius * (.88 + .24 * hash(index + 987))) continue
      this.original ??= { geometry: this.mesh.geometry, cells: this.cells.slice(), owned: this.ownsGeometry }
      if (this.mesh.geometry === this.original.geometry) this.ownsGeometry = false
      this.cells[index] = 0
      removed.push(index)
      const pick = count < limit ? count : Math.floor(hash(index + 7321) * (count + 1))
      count++
      if (pick < limit) {
        const point = new THREE.Vector3((x + .5 - this.nx / 2) * u, (y + .5 - this.ny / 2) * u, (z + .5 - this.nz / 2) * u)
        chips[pick] = { point: point.applyMatrix4(this.mesh.matrixWorld), color }
      }
    }
    if (!removed.length) return chips
    const border = new Set<number>()
    for (const index of removed) {
      const x = index % this.nx, y = Math.floor(index / this.nx) % this.ny, z = Math.floor(index / (this.nx * this.ny))
      for (const { n } of faces) {
        if (this.cell(x + n[0], y + n[1], z + n[2])) border.add(index + n[0] + this.nx * (n[1] + this.ny * n[2]))
      }
    }
    for (const index of border) {
      const rgb = this.cells[index], k = .53 + hash(index + 404) * .19
      this.cells[index] = ((Math.floor((rgb >>> 16) * k) << 16) |
        (Math.floor(((rgb >>> 8) & 255) * k * .87) << 8) | Math.floor((rgb & 255) * k * .76)) || 0x090809
    }
    return chips
  }

  breakLoose(anchored: boolean, limit: number, chips: Chip[]): { mesh: THREE.Mesh; size: THREE.Vector3 }[] {
    const { cells, nx, ny, nz, unit } = this
    const layer = nx * ny
    if (queue.length < cells.length) {
      queue = new Uint32Array(cells.length)
      seen = new Uint8Array(cells.length)
    } else seen.fill(0, 0, cells.length)
    const ranges: { start: number; end: number; ground: boolean }[] = []
    let head = 0, tail = 0, largest = 0
    function push(i: number) {
      if (!cells[i] || seen[i]) return
      seen[i] = 1
      queue[tail++] = i
    }
    for (let i = 0; i < cells.length; i++) {
      if (!cells[i] || seen[i]) continue
      const start = tail
      let ground = false
      push(i)
      while (head < tail) {
        const j = queue[head++], x = j % nx, y = Math.floor(j / nx) % ny
        ground ||= y === 0
        if (x) push(j - 1)
        if (x + 1 < nx) push(j + 1)
        if (y) push(j - nx)
        if (y + 1 < ny) push(j + nx)
        if (j >= layer) push(j - layer)
        if (j + layer < cells.length) push(j + layer)
      }
      const widest = ranges[largest]
      if (!widest || tail - start > widest.end - widest.start) largest = ranges.length
      ranges.push({ start, end: tail, ground })
    }
    const loose: { mesh: THREE.Mesh; size: THREE.Vector3 }[] = []
    if (!ranges.length || (ranges.length === 1 && (!anchored || ranges[0].ground))) return loose
    const world = this.mesh.matrixWorld
    const debrisLimit = chips.length + 16
    for (const [id, range] of ranges.entries()) {
      if (anchored ? range.ground : id === largest) continue
      const { start, end } = range
      const makeChunk = end - start >= 12 && loose.length < limit
      let minX = nx, minY = ny, minZ = nz, maxX = 0, maxY = 0, maxZ = 0
      const stride = Math.max(1, Math.floor((end - start) / 4))
      for (let j = start; j < end; j++) {
        const i = queue[j], x = i % nx, y = Math.floor(i / nx) % ny, z = Math.floor(i / layer)
        if (makeChunk) {
          minX = Math.min(minX, x); minY = Math.min(minY, y); minZ = Math.min(minZ, z)
          maxX = Math.max(maxX, x); maxY = Math.max(maxY, y); maxZ = Math.max(maxZ, z)
        } else {
          if (chips.length < debrisLimit && (j - start) % stride === 0) chips.push({
            color: cells[i], point: new THREE.Vector3((x + .5 - nx / 2) * unit, (y + .5 - ny / 2) * unit, (z + .5 - nz / 2) * unit).applyMatrix4(world),
          })
          cells[i] = 0
        }
      }
      if (!makeChunk) continue
      const w = maxX - minX + 1, h = maxY - minY + 1, d = maxZ - minZ + 1
      const chunk = new Voxels(w, h, d, unit)
      for (let j = start; j < end; j++) {
        const i = queue[j]
        const x = i % nx - minX, y = Math.floor(i / nx) % ny - minY, z = Math.floor(i / layer) - minZ
        chunk.cells[(z * h + y) * w + x] = cells[i]
        cells[i] = 0
      }
      chunk.rebuild()
      chunk.mesh.position.set((minX + maxX + 1 - nx) * unit / 2, (minY + maxY + 1 - ny) * unit / 2,
        (minZ + maxZ + 1 - nz) * unit / 2).applyMatrix4(world)
      this.mesh.getWorldQuaternion(chunk.mesh.quaternion)
      loose.push({ mesh: chunk.mesh, size: new THREE.Vector3(w * unit, h * unit, d * unit) })
    }
    return loose
  }

  supportsWheel(at: THREE.Vector3): boolean {
    const { nx, ny, nz, unit } = this
    const minX = Math.min(at.x - Math.sign(at.x) * .50, at.x + Math.sign(at.x) * .15)
    const maxX = Math.max(at.x - Math.sign(at.x) * .50, at.x + Math.sign(at.x) * .15)
    let solid = 0
    for (let x = Math.max(0, Math.floor(minX / unit + nx / 2)); x < Math.min(nx, Math.ceil(maxX / unit + nx / 2)); x++) {
      for (let y = Math.max(0, Math.floor((at.y + .22) / unit + ny / 2)); y < Math.min(ny, Math.ceil((at.y + .76) / unit + ny / 2)); y++) {
        for (let z = Math.max(0, Math.floor((at.z - .42) / unit + nz / 2)); z < Math.min(nz, Math.ceil((at.z + .42) / unit + nz / 2)); z++) {
          if (this.cell(x, y, z) && ++solid >= 3) return true
        }
      }
    }
    return false
  }

  reset(): void {
    if (!this.original) return
    if (this.mesh.geometry !== this.original.geometry) this.mesh.geometry.dispose()
    this.mesh.geometry = this.original.geometry
    this.cells.set(this.original.cells)
    this.ownsGeometry = this.original.owned
    this.original = undefined
  }

  hasOpening(start: number, end: number) {
    let width = 0
    for (let x = start; x < end; x++) {
      let clear = true
      for (let y = Math.floor(.28 / this.unit); y < Math.min(this.ny, Math.ceil(1.28 / this.unit)); y++) {
        for (let z = 0; z < this.nz; z++) if (this.cell(x, y, z)) clear = false
      }
      width = clear ? width + this.unit : 0
      if (width >= .96) return true
    }
    return false
  }
}
