import * as THREE from 'three'
import { contact, disposeMeshes, shadowStyle } from './art'
import { garage, type Kind } from './catalog'
import { buildCity, type Target } from './city'
import { courses, type Course } from './courses'
import { Pickups } from './pickups'
import { sample, traffic, type Trip } from './traffic'
import { cloneVehicle, makeVehicle, type VehicleModel } from './vehicles'

export interface Ride {
  kind: Kind
  model: VehicleModel
  velocity: THREE.Vector3
  start: THREE.Vector3
  trip?: Trip
}

type Traffic = readonly [Kind, number]

interface Rest {
  parent: THREE.Object3D | null
  position: THREE.Vector3
  rotation: THREE.Quaternion
  visible: boolean
}

export class Stage {
  readonly group = new THREE.Group()
  readonly targets: Target[]
  readonly rides: Ride[] = []
  readonly course: Course
  readonly deck?: THREE.Group
  readonly prizes: Pickups
  hero: Ride
  private readonly templates = new Map<string, VehicleModel>()
  private readonly rest = new Map<THREE.Object3D, Rest>()
  private readonly shade = shadowStyle()

  constructor(scene: THREE.Scene, readonly junction: number, public car: number) {
    this.course = courses[junction]
    this.targets = buildCity(this.group, junction)
    const deck = this.group.getObjectByName('flyover')
    this.deck = deck instanceof THREE.Group ? deck : undefined
    this.prizes = new Pickups(this.group, this.course)
    const player = garage[car] ?? garage[0]
    this.hero = this.add([player.kind, player.color], this.course.startX, this.course.startZ, 0)
    const { trips, parked } = traffic(junction)
    for (const trip of trips) this.add([trip.kind, trip.color], 0, 0, 0).trip = trip
    for (const p of parked) this.add([p.kind, p.color], p.x, p.z, p.yaw)
    this.poseTraffic(0)
    scene.add(this.group)
    for (const { model, start } of this.rides) {
      start.copy(model.root.position)
      model.root.traverse(obj => this.remember(obj))
    }
    for (const target of this.targets) this.remember(target.obj)
  }

  poseTraffic(seconds: number): void {
    for (const { trip, model, velocity } of this.rides) {
      if (!trip) continue
      const { root } = model
      root.rotation.set(0, sample(trip, seconds, root.position, velocity), 0)
      root.position.y += model.height / 2
      root.visible = Math.abs(root.position.x) <= 105 && root.position.z <= this.course.startZ + 22
    }
  }

  private add([kind, color]: Traffic, x: number, z: number, yaw: number): Ride {
    const key = `${kind}:${color}`
    let template = this.templates.get(key)
    if (!template) {
      template = makeVehicle(kind, color)
      this.templates.set(key, template)
    }
    const model = cloneVehicle(template)
    model.root.position.set(x, model.height / 2, z)
    model.root.rotation.y = yaw
    const shadow = contact(this.shade, 0, -model.height / 2 + .018, 0, model.width * 1.58, model.length * 1.28)
    shadow.name = 'contact'
    model.root.add(shadow)
    this.group.add(model.root)
    const ride = { kind, model, velocity: new THREE.Vector3(), start: model.root.position.clone() }
    this.rides.push(ride)
    return ride
  }

  private remember(obj: THREE.Object3D) {
    this.rest.set(obj, { parent: obj.parent, position: obj.position.clone(), rotation: obj.quaternion.clone(), visible: obj.visible })
  }

  selectCar(car: number) {
    if (car === this.car) return
    this.reset()
    this.hero.model.root.traverse(obj => this.rest.delete(obj))
    this.hero.model.root.removeFromParent()
    const player = garage[car] ?? garage[0]
    this.car = car
    this.hero = this.add([player.kind, player.color], this.course.startX, this.course.startZ, 0)
    this.rides[0] = this.rides.pop()!
    this.hero.model.root.traverse(obj => this.remember(obj))
  }

  reset(): void {
    for (const { model } of this.rides) model.shell.reset()
    for (const target of this.targets) target.vox?.reset()
    for (const [obj, rest] of this.rest) {
      if (rest.parent && obj.parent !== rest.parent) rest.parent.add(obj)
      obj.position.copy(rest.position)
      obj.quaternion.copy(rest.rotation)
      obj.visible = rest.visible
    }
    this.poseTraffic(0)
    if (this.deck) this.deck.visible = true
    this.prizes.update(0)
  }

  dispose(): void {
    this.reset()
    this.group.removeFromParent()
    disposeMeshes(this.group, ...this.targets.map(target => target.obj),
      ...this.rides.flatMap(({ model }) => [model.root, model.shell.mesh, ...model.wheels]),
      ...Array.from(this.templates.values(), model => model.root))
    this.templates.clear()
    this.rest.clear()
    this.group.clear()
  }
}
