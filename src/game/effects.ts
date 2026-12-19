import * as THREE from 'three'
import { contact, linear, rng, shadowStyle } from './art'
import type { RunEvent } from './run'

const CAP = 1600
const SMOKE = 0, DEBRIS = 1, EMBER = 2, WATER = 3

interface Particle {
  position: THREE.Vector3
  velocity: THREE.Vector3
  angle: number
  spin: number
  color: number
  scale: number
  life: number
  age: number
  kind: number
}

const particle = (): Particle => ({
  position: new THREE.Vector3(), velocity: new THREE.Vector3(), angle: 0, spin: 0,
  color: 0, scale: 0, life: 0, age: 0, kind: SMOKE,
})

export class Effects {
  private readonly root = new THREE.Group()
  private readonly geometry = new THREE.BoxGeometry()
  private readonly solids = new THREE.InstancedMesh(this.geometry, new THREE.MeshLambertMaterial(), CAP)
  private readonly embers = new THREE.InstancedMesh(this.geometry, new THREE.MeshBasicMaterial(), CAP)
  private readonly wave = new THREE.Mesh(new THREE.RingGeometry(.93, 1, 48),
    new THREE.MeshBasicMaterial({ color: 0xffcb78, transparent: true, depthWrite: false, side: THREE.DoubleSide }))
  private readonly light = new THREE.PointLight(0xff9139, 0, 20, 1.65)
  private readonly scorch = shadowStyle()
  private readonly scorchMarks: THREE.Mesh[] = []
  private readonly data = Array.from({ length: CAP }, particle)
  private readonly object = new THREE.Object3D()
  private readonly random = rng(16529)
  private sprays: { at: THREE.Vector3; remaining: number; next: number }[] = []
  private count = 0
  private write = 0
  private waveAge = 0
  private waveLength = 0
  private waveRadius = 1

  constructor(scene: THREE.Scene) {
    this.wave.rotation.x = -Math.PI / 2
    this.solids.frustumCulled = this.embers.frustumCulled = false
    this.solids.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    this.embers.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    this.root.add(this.solids, this.embers, this.wave, this.light)
    scene.add(this.root)
    this.clear()
  }

  private add(at: THREE.Vector3, kind: number, color: number, size: number, life: number, x: number, y: number, z: number) {
    let p: Particle
    if (this.count < CAP) p = this.data[this.count++]
    else {
      p = this.data[this.write]
      this.write = (this.write + 1) % CAP
    }
    p.position.copy(at)
    p.velocity.set(x, y, z)
    p.kind = kind
    p.color = color
    p.scale = size
    p.life = life
    p.angle = this.random() * 6.3
    p.spin = (this.random() - .5) * (kind === DEBRIS ? 11 : 4)
    p.age = 0
  }

  event(event: RunEvent) {
    if (event.kind === 'chips') {
      for (const chip of event.chips) {
        const power = .20 * event.power + 2.1
        const x = (chip.point.x - event.at.x) * .8 + (this.random() - .5)
        const z = (chip.point.z - event.at.z) * .8 + (this.random() - .5)
        this.add(chip.point, DEBRIS, chip.color, .085 + this.random() * .115, 1.5 + this.random() * 3,
          x * power, 1.8 + this.random() * power, z * power)
      }
    } else if (event.kind === 'impact') {
      const { at, power } = event
      for (let i = 0; i < Math.min(39, power * 1.8); i++) {
        const spread = 3.8 + power * .22
        this.add(at, EMBER, i % 3 === 0 ? 0xfffcbd : i % 3 === 1 ? 0xffae3e : 0xff722a,
          .042 + this.random() * .087, .14 + this.random() * .51,
          (this.random() - .5) * spread * 2, this.random() * spread + .9, (this.random() - .5) * spread * 2)
      }
      for (let i = 0; i < 3; i++) this.smoke(at, false)
    } else if (event.kind === 'explosion') {
      const { at, power, surface } = event
      this.wave.position.set(at.x, surface + .035, at.z)
      this.waveRadius = power
      this.waveLength = .72
      this.waveAge = 0
      this.light.position.copy(at)
      this.light.position.y += 2
      this.light.intensity = power * 7
      if (this.scorchMarks.length >= 16) this.scorchMarks.shift()?.removeFromParent()
      const mark = contact(this.scorch, at.x, surface + .034 + this.scorchMarks.length * .00003, at.z, power * .84, power * .84)
      this.scorchMarks.push(mark)
      this.root.add(mark)
      for (let i = 0; i < 140; i++) {
        const angle = this.random() * Math.PI * 2
        const speed = this.random() * (2.5 + power * .46) + 1
        const palette = [0xfff3a1, 0xffc748, 0xff8027, 0xff4e23]
        this.add(at, EMBER, palette[i % 4], .10 + this.random() * (i < 54 ? .78 : .21),
          .20 + this.random() * .86, Math.cos(angle) * speed, this.random() * power * .66 + .75, Math.sin(angle) * speed)
      }
      for (let i = 0; i < 18; i++) {
        this.add(at, SMOKE, i % 2 ? 0x788088 : 0x4d5260, .21 + this.random() * .42, 1 + this.random() * 1.7,
          (this.random() - .5) * 4.2, 1.9 + this.random() * 4, (this.random() - .5) * 4.2)
      }
    } else if (event.kind === 'water') {
      const at = event.at.clone()
      at.y = Math.max(.5, at.y)
      this.sprays.push({ at, remaining: 4.4, next: 0 })
    }
  }

  smoke(at: THREE.Vector3, exhaust: boolean) {
    const spread = exhaust ? .27 : 1.4
    this.add(at, SMOKE, exhaust ? 0x9a9ca2 : this.random() > .56 ? 0x70747f : 0x868c95,
      exhaust ? .04 + this.random() * .04 : .12 + this.random() * .13, exhaust ? .42 : 1.3 + this.random(),
      (this.random() - .5) * spread, .25 + this.random() * spread, (this.random() - .5) * spread + (exhaust ? .32 : 0))
  }

  fire(at: THREE.Vector3) {
    const colors = [0xff461b, 0xff8715, 0xffd52f]
    for (let i = 0; i < 5; i++) this.add(at, EMBER, colors[i % 3], .16 + this.random() * .24,
      .34 + this.random() * .25, (this.random() - .5) * 1.4, 2 + this.random() * 2.2, (this.random() - .5) * 1.4)
  }

  nitro(at: THREE.Vector3, direction: THREE.Vector3) {
    for (let i = 0; i < 5; i++) this.add(at, EMBER, i < 2 ? 0x88ebff : i < 4 ? 0xffcb70 : 0xff734a,
      .11 + this.random() * .18, .12 + this.random() * .25,
      direction.x * 8 + (this.random() - .5) * 3, .29 + this.random() * 1.05, direction.z * 8 + (this.random() - .5) * 3)
  }

  update(dt: number) {
    if (!dt) return
    this.waveAge += dt
    this.light.intensity *= Math.exp(-dt * 10)
    if (this.light.intensity < .1) this.light.intensity = 0
    for (let i = this.sprays.length - 1; i >= 0; i--) {
      const spray = this.sprays[i]
      spray.remaining -= dt
      spray.next -= dt
      if (spray.remaining <= 0) { this.sprays.splice(i, 1); continue }
      if (spray.next <= 0) {
        spray.next += .067
        for (let count = 0; count < 4; count++) this.add(spray.at, WATER, count % 2 ? 0x79d9fb : 0xc5f4ff,
          .043 + this.random() * .071, .7 + this.random() * .34,
          (this.random() - .5) * 2.4, 4 + this.random() * 4, (this.random() - .5) * 2.4)
      }
    }
    let i = 0
    while (i < this.count) {
      const p = this.data[i]
      p.age += dt
      if (p.age >= p.life) {
        this.data[i] = this.data[--this.count]
        this.data[this.count] = p
        continue
      }
      p.position.addScaledVector(p.velocity, dt)
      p.angle += p.spin * dt
      if (p.kind !== SMOKE) {
        p.velocity.y -= dt * (p.kind === DEBRIS || p.kind === WATER ? 14 : 7)
        if (p.position.y < p.scale * .5) {
          p.position.y = p.scale * .5
          p.velocity.y = Math.abs(p.velocity.y) * .29
          p.velocity.x *= .64
          p.velocity.z *= .64
          p.spin *= .58
        }
      }
      i++
    }
  }

  draw() {
    let solid = 0, hot = 0
    for (let i = 0; i < this.count; i++) {
      const p = this.data[i]
      const fx = p.kind === EMBER || p.kind === WATER
      const scale = p.scale * (p.kind === SMOKE ? (1 + p.age * .86) * Math.min(1, (1 - p.age / p.life) * 2.6)
        : p.kind === DEBRIS ? Math.min(1, (1 - p.age / p.life) * 4) : 1 - p.age / p.life * .59)
      this.object.scale.setScalar(scale)
      if (p.kind === WATER) this.object.scale.y *= 1.7
      this.object.rotation.set(p.angle, p.angle * .66, p.angle * .18)
      this.object.position.copy(p.position)
      this.object.updateMatrix()
      const n = fx ? hot++ : solid++
      const mesh = fx ? this.embers : this.solids
      mesh.setMatrixAt(n, this.object.matrix)
      mesh.setColorAt(n, linear(p.color))
    }
    for (const [mesh, count] of [[this.solids, solid], [this.embers, hot]] as const) {
      mesh.count = count
      if (count) {
        mesh.instanceMatrix.needsUpdate = true
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
      }
    }
    this.wave.visible = this.waveAge < this.waveLength
    if (this.wave.visible) {
      const t = this.waveAge / this.waveLength
      this.wave.scale.setScalar(this.waveRadius * (.14 + .86 * (1 - (1 - t) ** 2)))
      this.wave.material.opacity = (1 - t) * .87
    }
  }

  clear(): void {
    this.count = this.write = this.waveLength = 0
    this.sprays.length = 0
    this.solids.count = this.embers.count = 0
    this.wave.visible = false
    this.light.intensity = 0
    for (const mark of this.scorchMarks) mark.removeFromParent()
    this.scorchMarks.length = 0
  }

  dispose(): void {
    this.root.removeFromParent()
    this.solids.dispose()
    this.embers.dispose()
    this.solids.material.dispose()
    this.embers.material.dispose()
    this.geometry.dispose()
    this.wave.material.dispose()
    this.wave.geometry.dispose()
    this.scorch.material.map?.dispose()
    this.scorch.material.dispose()
    this.scorch.geometry.dispose()
  }
}
