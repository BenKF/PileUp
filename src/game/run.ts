import RAPIER from '@dimforge/rapier3d-compat'
import * as THREE from 'three'
import { disposeMeshes, hash, rng } from './art'
import { garage, handling, ramp, type Kind } from './catalog'
import type { Target } from './city'
import { Control, type Phase } from './controls'
import type { Ride, Stage } from './stage'
import type { Chip, Voxels } from './voxels'

export const STEP = 1 / 60
const CRASH = 12
const CHAIN = 138
const up = new THREE.Vector3(0, 1, 0)
const zero = new THREE.Vector3()
const { clamp, damp } = THREE.MathUtils
const carLayer = 1, propLayer = 2, structure = 4, ground = 8, spare = 16
const layers = (mask: number, filter: number) => (mask << 16) | filter
const masses: Record<Kind, number> = { gt: 1.9, rs: 1.42, pickup: 1.8, sedan: 1.13, taxi: 1.35, van: 1.4, bus: 3.2, tanker: 3.5, truck: 2.5 }
const prices: Record<Kind, number> = { gt: 38000, rs: 45000, pickup: 40000, sedan: 24000, taxi: 32000, van: 43000, bus: 95000, tanker: 130000, truck: 76000 }

export type RunEvent =
  | { kind: 'impact' | 'explosion' | 'water' | 'charge'; at: THREE.Vector3; power: number }
  | { kind: 'chips'; at: THREE.Vector3; chips: Chip[]; power: number }
  | { kind: 'award'; at: THREE.Vector3; amount: number }

interface Slice {
  collider: RAPIER.Collider
  start: number
  end: number
}

interface Entity {
  id: number
  body: RAPIER.RigidBody
  collider: RAPIER.Collider
  slices: Slice[]
  obj: THREE.Object3D
  ride?: Ride
  target?: Target
  offset: THREE.Vector3
  rest: THREE.Quaternion
  previous: THREE.Vector3
  value: number
  paid: number
  active: boolean
  driving: boolean
  disabled: boolean
  gouges: number
  lastGouge: number
  fuse: number
  exploded: boolean
  aired: boolean
  rolled: boolean
  wheelLost: boolean
}

export class Run {
  readonly world = new RAPIER.World({ x: 0, y: -17, z: 0 })
  private readonly queue = new RAPIER.EventQueue(true)
  readonly events: RunEvent[] = []
  private readonly entities: Entity[] = []
  private readonly map = new Map<number, Entity>()
  private readonly props = new Map<Target, Entity>()
  private readonly wheels: { body: RAPIER.RigidBody; mesh: THREE.Mesh }[] = []
  private readonly chunks: { body: RAPIER.RigidBody; mesh: THREE.Mesh }[] = []
  private readonly dirty = new Set<Voxels>()
  readonly burning = new Set<Ride>()
  private readonly pairs = new Map<number, number>()
  private readonly random: () => number
  private readonly hero: Entity
  private readonly handling: typeof handling[keyof typeof handling]
  private readonly temp = new THREE.Vector3()
  private readonly quat = new THREE.Quaternion()
  readonly focus = new THREE.Vector3()
  tick = 0
  slowTicks = 0
  phase: Extract<Phase, 'drive' | 'crash'> = 'drive'
  finished = false
  vehicleDamage = 0
  propertyDamage = 0
  bonus = 0
  vehicles = 0
  explosions = 0
  chain = 0
  bestChain = 0
  multiplier = 1
  speed = 0
  boost = 1
  charge = 0
  blasted = false
  left = CRASH
  message = ''
  boosting = false
  private yaw = 0
  private messageUntil = 0
  private lastChain = -CHAIN
  private crashTick = 0
  private onRamp = false
  private inAir = false
  private pitch = 0
  private jumped = false
  private readonly euler = new THREE.Euler(0, 0, 0, 'YXZ')

  constructor(private readonly stage: Stage) {
    this.random = rng(59517 + stage.junction * 7919 + stage.car * 137)
    this.handling = handling[garage[stage.car].kind]
    this.world.timestep = STEP
    this.world.createCollider(RAPIER.ColliderDesc.cuboid(125, .5, 125).setTranslation(0, -.5, 0)
      .setCollisionGroups(layers(ground, carLayer | propLayer | spare)).setFriction(.72))
    this.sidewalks()
    this.hero = this.makeRide(stage.hero)
    this.hero.active = true
    for (const ride of stage.rides) if (ride !== stage.hero) this.makeRide(ride)
    for (const target of stage.targets) this.makeTarget(target)
    this.focus.copy(stage.hero.start)
  }

  get score() { return this.vehicleDamage + this.propertyDamage + this.bonus }

  private sidewalks() {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const positions: number[] = []
      for (const z of [7.12, 7.82, 95]) for (const x of [7.12, 7.82, 95]) {
        positions.push(x * sx, x === 7.12 || z === 7.12 ? .005 : .21, z * sz)
      }
      const indices: number[] = []
      for (const i of [0, 1, 3, 4]) {
        if (sx === sz) indices.push(i, i + 3, i + 1, i + 1, i + 3, i + 4)
        else indices.push(i, i + 1, i + 3, i + 1, i + 4, i + 3)
      }
      this.world.createCollider(RAPIER.ColliderDesc.trimesh(new Float32Array(positions), new Uint32Array(indices))
        .setCollisionGroups(layers(ground, carLayer | propLayer | spare)).setFriction(.74))
    }
  }

  private register(body: RAPIER.RigidBody, collider: RAPIER.Collider, obj: THREE.Object3D, value: number): Entity {
    const entity: Entity = {
      id: this.entities.length, body, collider, obj, value, slices: [],
      offset: new THREE.Vector3(), rest: new THREE.Quaternion(), previous: new THREE.Vector3(),
      active: false, driving: false, disabled: false, paid: 0, gouges: 0,
      lastGouge: -1000, fuse: 0, exploded: false, aired: false, rolled: false, wheelLost: false,
    }
    this.entities.push(entity)
    this.map.set(collider.handle, entity)
    return entity
  }

  private makeRide(ride: Ride) {
    const { root, width, height, length } = ride.model
    const { x, y, z } = root.position
    const mass = ride === this.stage.hero ? this.handling.mass : masses[ride.kind]
    const body = this.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x, y, z).setRotation(root.quaternion)
      .setGravityScale(0).setLinearDamping(.09).setAngularDamping(.56).setCcdEnabled(true))
    const collider = this.world.createCollider(RAPIER.ColliderDesc.cuboid(width * .465, height * .49, length * .478)
      .setMass(mass).setRestitution(.34).setFriction(.48)
      .setCollisionGroups(layers(carLayer, carLayer | propLayer | structure | ground))
      .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS), body)
    const e = this.register(body, collider, root, ride === this.stage.hero ? 0 : prices[ride.kind])
    e.ride = ride
    e.driving = true
    return e
  }

  private makeTarget(target: Target) {
    const p = target.hitCenter ?? target.center
    const size = target.hitSize ?? target.size
    const fixed = !!target.fixed
    const body = this.world.createRigidBody((fixed ? RAPIER.RigidBodyDesc.fixed() : RAPIER.RigidBodyDesc.dynamic()
      .setGravityScale(0).setLinearDamping(.21).setAngularDamping(.8).setCcdEnabled(true))
      .setTranslation(p.x, p.y, p.z))
    const makeShape = (w: number, h: number, d: number) => RAPIER.ColliderDesc.cuboid(w / 2, h / 2, d / 2)
      .setMass(clamp(size.x * size.y * size.z * .33, .045, .42)).setFriction(.43).setRestitution(.24)
      .setCollisionGroups(fixed ? layers(structure, carLayer | propLayer | spare) : layers(propLayer, carLayer | structure | ground))
      .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS)
    const panel = target.kind === 'storefront' ? target.vox : undefined
    if (panel) {
      const slices: Slice[] = []
      const count = clamp(Math.round(panel.nx * panel.unit / 2.65), 3, 5)
      const side = new THREE.Vector3(1, 0, 0).applyQuaternion(panel.mesh.quaternion)
      for (let i = 0; i < count; i++) {
        const start = Math.floor(i * panel.nx / count), end = Math.floor((i + 1) * panel.nx / count)
        const along = ((start + end - panel.nx) / 2) * panel.unit
        const width = (end - start) * panel.unit
        const shape = Math.abs(side.x) > .5 ? makeShape(width, size.y, size.z) : makeShape(size.x, size.y, width)
        slices.push({ start, end, collider: this.world.createCollider(shape.setTranslation(side.x * along, 0, side.z * along), body) })
      }
      const e = this.register(body, slices[0].collider, target.obj, target.value)
      for (const slice of slices) this.map.set(slice.collider.handle, e)
      e.target = target
      e.slices = slices
      this.props.set(target, e)
    } else {
      const e = this.register(body, this.world.createCollider(makeShape(size.x, size.y, size.z), body), target.obj, target.value)
      e.target = target
      e.offset.copy(target.obj.position).sub(p)
      e.rest.copy(target.obj.quaternion)
      this.props.set(target, e)
      if (target.kind === 'awning' || target.kind === 'canopy') {
        e.disabled = true
        body.setEnabled(false)
      }
    }
  }

  private say(text: string, seconds = 1.6) {
    this.message = text
    this.messageUntil = this.tick + Math.round(seconds / STEP)
  }

  private sync(e: Entity) {
    if (e.target?.fixed || e.disabled) return
    const p = e.body.translation(), q = e.body.rotation()
    this.quat.set(q.x, q.y, q.z, q.w)
    e.obj.position.set(p.x, p.y, p.z).add(this.temp.copy(e.offset).applyQuaternion(this.quat))
    e.obj.quaternion.copy(this.quat).multiply(e.rest)
  }

  private release(e: Entity) {
    e.active = true
    if (e.target?.fixed) return
    e.driving = false
    e.body.setGravityScale(1, true)
    if (e.ride) {
      const shadow = e.obj.getObjectByName('contact')
      if (shadow) shadow.visible = false
    }
  }

  private award(e: Entity, strength: number, at: THREE.Vector3) {
    if (!e.value || e.paid >= e.value) return
    const first = !e.paid
    const fraction = e.ride ? clamp((strength - 2) * .038, .05, 1) : clamp(.22 + strength * .073, .3, 1)
    const paid = Math.floor(e.value * fraction) - e.paid
    if (paid <= 0) return
    e.paid += paid
    if (e.ride) {
      if (first) {
        this.vehicles++
        this.chain = this.tick - this.lastChain <= CHAIN ? this.chain + 1 : 1
        this.bestChain = Math.max(this.bestChain, this.chain)
        if (this.chain >= 2) this.say(this.chain >= 5 ? 'MEGA PILEUP!' : 'CHAIN REACTION!')
        this.multiplier = Math.min(2.5, 1 + (this.chain - 1) * .3)
        this.lastChain = this.tick
      }
      this.vehicleDamage += paid
    } else this.propertyDamage += paid
    const extra = Math.round(paid * (this.multiplier - 1))
    this.bonus += extra
    this.events.push({ kind: 'award', at: at.clone(), amount: paid + extra })
  }

  private startCrash(at: THREE.Vector3) {
    if (this.phase === 'crash') return
    this.phase = 'crash'
    this.crashTick = this.tick
    this.slowTicks = 11
    if (this.stage.junction === 2) this.addRampSurface()
    this.focus.copy(at)
    this.release(this.hero)
    this.boosting = false
    this.say('FIRST IMPACT!')
    const v = this.hero.body.linvel()
    this.hero.body.setLinvel({ x: v.x * 1.14, y: Math.max(v.y, 4.4), z: v.z - 3.3 }, true)
  }

  private addRampSurface() {
    const { x, near, far, width, rise } = ramp
    const l = x - width / 2, r = x + width / 2
    this.world.createCollider(RAPIER.ColliderDesc.trimesh(new Float32Array([
      l, 0, near, r, 0, near, r, rise, far, l, rise, far, l, 0, far, r, 0, far,
    ]), new Uint32Array([0, 1, 2, 0, 2, 3, 3, 2, 5, 3, 5, 4, 0, 3, 4, 1, 5, 2]))
      .setCollisionGroups(layers(ground, carLayer | propLayer | spare)).setFriction(.69))
  }

  private contact(a: RAPIER.Collider, b: RAPIER.Collider) {
    const point = new THREE.Vector3()
    let count = 0
    this.world.contactPair(a, b, m => {
      for (let i = 0; i < m.numSolverContacts(); i++) {
        const p = m.solverContactPoint(i)
        point.x += p.x; point.y += p.y; point.z += p.z
        count++
      }
    })
    if (count) return point.divideScalar(count)
    const p = a.projectPoint(b.translation(), false)?.point ?? a.translation()
    return point.set(p.x, p.y, p.z)
  }

  private dropLinked(target: Target, at: THREE.Vector3, strength: number) {
    const e = target.linked && this.props.get(target.linked)
    if (!e?.disabled) return
    e.disabled = false
    e.body.setEnabled(true)
    this.release(e)
    const canopy = e.target?.kind === 'canopy'
    const v = e.obj.position.clone().sub(at).setY(0).normalize().multiplyScalar(canopy ? 1.3 : 3.2)
    const sign = at.x > e.obj.position.x ? -1 : 1
    e.body.setLinvel({ x: v.x, y: canopy ? .12 : 2.6, z: v.z }, true)
    e.body.setAngvel(canopy ? { x: .20 * sign, y: .12, z: .28 * sign } : { x: 2.4, y: .54, z: -1.2 }, true)
    this.award(e, strength, at)
    if (canopy) for (const support of this.entities) {
      if (support.target?.kind !== 'support' || support.target.linked !== e.target) continue
      this.release(support)
      const out = support.obj.position.clone().sub(e.obj.position).setY(0).normalize()
      support.body.setLinvel({ x: out.x * 2.0, y: .65, z: out.z * 2.0 }, true)
      support.body.setAngvel({ x: out.z * 1.55, y: .35, z: -out.x * 1.55 }, true)
      this.award(support, Math.max(7, strength * .61), support.obj.position)
    }
  }

  private detachWheel(e: Entity, at: THREE.Vector3, unsupported?: THREE.Mesh) {
    if (!e.ride || (!unsupported && e.wheelLost) || this.wheels.length >= 20) return
    const p = new THREE.Vector3()
    let nearest = unsupported
    let dist = 1.43
    for (const wheel of unsupported ? [] : e.ride.model.wheels) {
      if (wheel.parent !== e.obj) continue
      wheel.getWorldPosition(p)
      const d = p.distanceTo(at)
      if (d < dist) { nearest = wheel; dist = d }
    }
    if (!nearest) return
    e.wheelLost = true
    this.stage.group.attach(nearest)
    const { x, y, z } = nearest.position
    const body = this.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x, y, z)
      .setRotation(nearest.quaternion).setLinearDamping(.35).setAngularDamping(.55).setCcdEnabled(true))
    this.world.createCollider(RAPIER.ColliderDesc.ball(e.ride.model.width > 2.7 ? .58 : .40)
      .setMass(.11).setRestitution(.60).setFriction(.64)
      .setCollisionGroups(layers(spare, ground | structure)), body)
    p.copy(nearest.position).sub(e.obj.position).setY(.44).normalize().multiplyScalar(7)
    const v = e.body.linvel()
    p.addScaledVector(new THREE.Vector3(v.x, v.y, v.z), .44).clampLength(0, 18)
    body.setLinvel(p, true)
    body.setAngvel({ x: 10, y: 1.9, z: -3.5 }, true)
    this.wheels.push({ body, mesh: nearest })
  }

  private addChunk(e: Entity, at: THREE.Vector3, mesh: THREE.Mesh, size: THREE.Vector3) {
    const key = this.tick * 1009 + e.id * 277 + this.chunks.length
    const v = e.body.linvel(), pos = mesh.position
    const out = pos.clone().sub(at).setY(0)
    if (out.lengthSq() < .01) out.set(hash(key) - .5, 0, hash(key + 1) - .5)
    out.normalize().multiplyScalar(1.1 + hash(key + 2) * 2.6)
    this.stage.group.add(mesh)
    const body = this.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(pos.x, pos.y, pos.z)
      .setRotation(mesh.quaternion).setLinearDamping(.38).setAngularDamping(.84))
    this.world.createCollider(RAPIER.ColliderDesc.cuboid(size.x * .42, size.y * .42, size.z * .42)
      .setMass(.16).setFriction(.57).setRestitution(.37).setCollisionGroups(layers(spare, ground | structure)), body)
    body.setLinvel({ x: v.x * .45 + out.x, y: Math.max(0, v.y * .45) + 1.9 + hash(key + 3) * 2, z: v.z * .45 + out.z }, true)
    body.setAngvel({ x: (hash(key + 4) - .5) * 8, y: (hash(key + 5) - .5) * 8, z: (hash(key + 6) - .5) * 8 }, true)
    this.chunks.push({ body, mesh })
  }

  private damage(e: Entity, at: THREE.Vector3, strength: number, blast = false) {
    this.award(e, strength, at)
    const fuel = e.ride?.kind === 'tanker' || e.target?.explosive
    if (fuel && !e.fuse && !e.exploded && strength >= (e.ride ? 8 : 4.5)) {
      e.fuse = this.tick + Math.round(21 + this.random() * 21)
    }
    if (e.target?.kind === 'support' && strength >= 13) this.dropLinked(e.target, at, strength)
    const vox = e.ride?.model.shell ?? e.target?.vox
    const max = e.ride ? 4 : 6
    if (vox && e.gouges < max && this.tick - e.lastGouge > 12) {
      const radius = e.ride ? clamp(.34 + strength * .042, .45, 1.52) : clamp(.43 + strength * .076, .58, 2.35)
      const chips = vox.gouge(at, radius, e.ride ? 27 : 42)
      if (chips.length) {
        e.gouges++
        e.lastGouge = this.tick
        for (const chunk of vox.breakLoose(!e.ride, Math.min(2, 18 - this.chunks.length), chips)) this.addChunk(e, at, chunk.mesh, chunk.size)
        this.dirty.add(vox)
        this.events.push({ kind: 'chips', at: at.clone(), chips, power: strength })
        if (e.ride) {
          const local = e.obj.worldToLocal(at.clone())
          for (const detail of e.obj.children) {
            if (detail instanceof THREE.Mesh && detail.name === 'decal' &&
                (detail.geometry.boundingBox?.distanceToPoint(local) ?? Infinity) < radius) detail.visible = false
          }
          if (strength > 14) this.detachWheel(e, at)
          for (const wheel of e.ride.model.wheels) {
            if (wheel.parent === e.obj && wheel.position.distanceTo(local) <= radius + .57 && !vox.supportsWheel(wheel.position)) {
              this.detachWheel(e, at, wheel)
            }
          }
        }
        if (e.target) {
          for (const slice of e.slices) if (slice.collider.isEnabled() && vox.hasOpening(slice.start, slice.end)) slice.collider.setEnabled(false)
          if (strength >= 13 || blast) this.dropLinked(e.target, at, strength)
        }
      }
    }
    if (e.target?.kind === 'hydrant' && !e.aired) {
      this.events.push({ kind: 'water', at: e.obj.position.clone(), power: strength })
      e.aired = true
    }
  }

  private hit(a: Entity, b: Entity, ca: RAPIER.Collider, cb: RAPIER.Collider) {
    if ((!a.active && !b.active) || a.disabled || b.disabled) return
    const strength = a.previous.distanceTo(b.previous)
    const heroHit = a === this.hero ? b : b === this.hero ? a : undefined
    if (strength < (heroHit && this.phase === 'drive' ? 3.8 : 4.45)) return
    const key = Math.min(a.id, b.id) * 4096 + Math.max(a.id, b.id)
    if (this.tick - (this.pairs.get(key) ?? -1000) < 16) return
    this.pairs.set(key, this.tick)
    const at = this.contact(ca, cb)
    const first = this.phase === 'drive' && heroHit &&
      (heroHit.ride || heroHit.target?.fixed || heroHit.target?.kind === 'tree' || heroHit.target?.kind === 'traffic light' ||
        (heroHit.target?.kind === 'support' && strength >= 13))
    if (first) this.startCrash(at)
    for (const e of [a, b]) {
      if (e === this.hero && this.phase === 'drive') continue
      const fresh = !e.active || e.driving
      this.release(e)
      this.damage(e, at, strength)
      if (e.ride && strength > 10 && (fresh || first || strength > 18)) {
        const v = e.body.linvel(), sign = this.random() < .5 ? -1 : 1
        const other = e === a ? b : a
        const side = Math.sign(e.obj.position.x - other.obj.position.x) || sign
        const lift = clamp((strength - 5) * .36, 2.1, e === this.hero ? 5.5 : 7.2)
        e.body.setLinvel({ x: v.x + side * (e === this.hero ? 1.25 : 3.4), y: Math.max(v.y, lift), z: v.z }, true)
        e.body.setAngvel({ x: sign * clamp(strength * .12, 1.6, 4), y: side * 1.65, z: -sign * 2.5 }, true)
      }
    }
    if (this.phase === 'crash' && strength >= 8) this.focus.lerp(at, .23)
    this.events.push({ kind: 'impact', at, power: strength })
  }

  private explode(source: Entity, player: boolean) {
    const at = source.obj.position.clone().add(new THREE.Vector3(0, .26, 0))
    const radius = player ? this.handling.blast : source.ride ? 11.8 : 7.2
    source.exploded = true
    source.fuse = 0
    this.explosions++
    this.slowTicks = Math.max(this.slowTicks, player ? 6 : 3)
    this.say(player ? 'AFTERBLAST!' : source.ride ? 'TANKER BLAST!' : 'FUEL BLAST!', 1.9)
    this.events.push({ kind: 'explosion', at, power: radius })
    this.focus.lerp(at, .68)
    const roof = source.target?.explosive ? source.target.linked : undefined
    if (source.target?.explosive) this.dropLinked(source.target, at, 22)
    for (const e of this.entities) {
      if (roof && e.target === roof) continue
      if (e !== source && (e.disabled || (e.target?.fixed && !e.target.vox))) continue
      if (e.exploded && e !== source) continue
      const colliders = e.slices.length ? e.slices.map(s => s.collider) : [e.collider]
      let hit: THREE.Vector3 | undefined
      let dist = radius
      for (const shape of colliders) {
        if (!shape.isEnabled()) continue
        const p = shape.projectPoint(at, true)?.point
        if (!p) continue
        const point = new THREE.Vector3(p.x, p.y, p.z)
        const d = point.distanceTo(at)
        if (d < dist) { dist = d; hit = point }
      }
      if (!hit) continue
      const force = 1 - dist / radius
      this.release(e)
      this.damage(e, hit, 6 + force * (player ? 20 : 16), true)
      if (e.ride && force >= .4) this.burning.add(e.ride)
      if (e === source && e.target && !e.ride) {
        e.obj.visible = false
        e.disabled = true
        e.body.setEnabled(false)
        continue
      }
      if (e.target?.fixed) continue
      const v = e.body.linvel()
      const delta = e.obj.position.clone().sub(at)
      if (delta.lengthSq() < .1) delta.set(this.random() - .5, .2, this.random() - .5)
      delta.setY(.10).normalize().multiplyScalar(force * (e.ride ? 15 : 11))
      e.body.setLinvel({ x: v.x * .48 + delta.x, y: Math.max(v.y, 1.8 + force * (e.ride ? 8.3 : 6)), z: v.z * .48 + delta.z }, true)
      e.body.setAngvel({ x: (this.random() - .5) * 9, y: (this.random() - .5) * 6, z: (this.random() - .5) * 11 }, true)
    }
  }

  private jumpVelocity() {
    const body = this.hero.body
    const p = body.translation()
    const inside = p.z <= ramp.near && p.z >= ramp.far && Math.abs(p.x - ramp.x) < ramp.width / 2
    if (!this.inAir && inside && !this.jumped) {
      this.onRamp = true
      const vy = Math.cos(this.yaw) * this.speed * ramp.rise / (ramp.near - ramp.far)
      this.pitch = Math.atan2(vy, Math.max(1, this.speed))
      return vy
    }
    if (this.onRamp) {
      this.onRamp = false
      this.inAir = true
      body.setGravityScale(1, true)
      if (p.z < ramp.far && !this.jumped) {
        this.jumped = true
        this.bonus += 10000
        this.say('STUNT JUMP!', 1.9)
        this.events.push({ kind: 'award', at: this.hero.obj.position.clone(), amount: 10000 })
      }
    }
    if (this.inAir) {
      const vy = body.linvel().y
      if (p.y <= this.hero.ride!.model.height * .5 + .10 && vy <= .45) {
        this.inAir = false
        this.pitch = 0
        body.setGravityScale(0, true)
        return 0
      }
      this.pitch = clamp(Math.atan2(vy, Math.max(1, this.speed)), -.22, .25)
      return vy
    }
    this.pitch = 0
    return 0
  }

  step(input: number): void {
    if (this.finished) return
    this.tick++
    this.slowTicks = Math.max(0, this.slowTicks - 1)
    if (this.tick > this.messageUntil) this.message = ''
    if (this.chain && this.tick - this.lastChain > CHAIN) { this.chain = 0; this.multiplier = 1 }
    const steer = Number(!!(input & Control.Right)) - Number(!!(input & Control.Left))
    const hero = this.hero
    if (this.phase === 'drive') {
      this.boosting = !!(input & Control.Boost) && this.boost > 0
      if (this.boosting) this.boost = Math.max(0, this.boost - STEP / 1.25)
      this.speed = Math.min(this.handling.cap, this.speed + (this.handling.acceleration + (this.boosting ? 10.6 : 0)) * STEP)
      this.yaw = damp(this.yaw, -steer * this.handling.steer, 8, STEP)
      const vy = this.stage.junction === 2 ? this.jumpVelocity() : 0
      hero.body.setRotation(this.pitch ? this.quat.setFromEuler(this.euler.set(this.pitch, this.yaw, 0)) : this.quat.setFromAxisAngle(up, this.yaw), true)
      hero.body.setAngvel(zero, true)
      hero.body.setLinvel({ x: -Math.sin(this.yaw) * this.speed, y: vy, z: -Math.cos(this.yaw) * this.speed }, true)
    } else {
      if (steer && (hero.obj.position.y > hero.ride!.model.height * .70 || this.speed > 4)) {
        hero.body.applyImpulse({ x: steer * .122, y: 0, z: 0 }, true)
      }
      const elapsed = (this.tick - this.crashTick) * STEP
      this.left = Math.max(0, CRASH - elapsed)
      const next = Math.min(1, this.score / 80000 + elapsed * .35)
      if (!this.blasted && this.charge < 1 && next === 1) {
        this.events.push({ kind: 'charge', at: hero.obj.position.clone(), power: 1 })
        this.say('BLAST READY')
      }
      this.charge = this.blasted ? 0 : next
      if (input & Control.Blast && this.charge === 1 && !this.blasted) {
        this.blasted = true
        this.charge = 0
        this.explode(hero, true)
      }
    }
    for (const e of this.entities) {
      if (e.disabled || e.target?.fixed) continue
      if (e !== hero && e.driving && e.ride) {
        const v = e.ride.velocity
        e.body.setLinvel(v, true)
        e.body.setAngvel(zero, true)
      }
      const v = e.body.linvel()
      e.previous.set(v.x, v.y, v.z)
      const limit = e.ride ? 43 : 19
      if (e.previous.lengthSq() > limit * limit) e.body.setLinvel(e.previous.clampLength(0, limit), true)
    }
    this.world.step(this.queue)
    for (const e of this.entities) this.sync(e)
    const contacts: [number, number][] = []
    this.queue.drainCollisionEvents((a, b, started) => {
      if (started && this.map.has(a) && this.map.has(b)) contacts.push(a < b ? [a, b] : [b, a])
    })
    contacts.sort((a, b) => a[0] - b[0] || a[1] - b[1])
    for (const [a, b] of contacts) this.hit(this.map.get(a)!, this.map.get(b)!, this.world.getCollider(a), this.world.getCollider(b))
    for (const e of this.entities) {
      if (e.disabled) continue
      if (e.fuse && this.tick >= e.fuse) this.explode(e, false)
      if (!e.ride) continue
      if (e.driving) {
        if (e !== hero && Math.abs(e.obj.position.x) > 85) {
          e.body.setEnabled(false); e.obj.visible = false; e.disabled = true
        } else {
          const speed = e === hero ? this.speed : e.ride.velocity.length()
          for (const wheel of e.ride.model.wheels) wheel.rotateX(-speed * STEP / .44)
        }
      } else if (this.phase === 'crash') {
        if (!e.aired && e.obj.position.y > e.ride.model.height * .5 + 1.68) {
          e.aired = true
          this.bonus += e === hero ? 2300 : 1100
          this.events.push({ kind: 'award', at: e.obj.position.clone(), amount: e === hero ? 2300 : 1100 })
          if (!this.message) this.say('AIRBORNE!')
        }
        if (!e.rolled && e.paid && this.temp.copy(up).applyQuaternion(e.obj.quaternion).y < -.45) {
          e.rolled = true
          this.bonus += 1750
          this.events.push({ kind: 'award', at: e.obj.position.clone(), amount: 1750 })
          if (!this.message) this.say('ROLLOVER!')
        }
      }
    }
    for (const { body, mesh } of this.wheels.concat(this.chunks)) {
      const p = body.translation(), q = body.rotation()
      mesh.position.set(p.x, p.y, p.z)
      mesh.quaternion.set(q.x, q.y, q.z, q.w)
    }
    if (this.phase === 'crash') {
      const v = hero.body.linvel()
      this.speed = Math.hypot(v.x, v.y, v.z)
      if (this.left <= 0) this.finished = true
    } else if (hero.obj.position.z < -32 || this.tick >= 324) {
      this.left = 0
      this.finished = true
      this.say('NO IMPACT')
    }
  }

  flushGeometry(): void {
    let budget = this.finished ? Infinity : 3
    for (const vox of this.dirty) {
      vox.rebuild()
      this.dirty.delete(vox)
      if (--budget === 0) break
    }
  }

  dispose(): void {
    this.dirty.clear()
    disposeMeshes(...this.chunks.map(({ mesh }) => mesh))
    for (const { mesh } of this.chunks) mesh.removeFromParent()
    this.queue.free()
    this.world.free()
    this.events.length = 0
  }
}
