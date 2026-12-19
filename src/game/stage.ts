import * as THREE from 'three'
import { contact, disposeMeshes, shadowStyle } from './art'
import { garage, type Kind } from './catalog'
import { buildCity, type Target } from './city'
import { cloneVehicle, makeVehicle, type VehicleModel } from './vehicles'

export interface Ride {
  kind: Kind
  model: VehicleModel
  velocity: THREE.Vector3
  start: THREE.Vector3
}

type Traffic = readonly [Kind, number]
const taxi: Traffic = ['taxi', 0xffbd27]
const blue: Traffic = ['sedan', 0x3994d4]
const ivory: Traffic = ['sedan', 0xf5d9aa]
const coral: Traffic = ['sedan', 0xd74a4e]
const teal: Traffic = ['sedan', 0x319d8c]
const van: Traffic = ['van', 0xcde0d6]
const bus: Traffic = ['bus', 0x2aa3a1]
const fruitBus: Traffic = ['bus', 0xf08a35]
const tanker: Traffic = ['tanker', 0xf08a32]
const truck: Traffic = ['truck', 0x427db3]
const pickup: Traffic = ['pickup', 0x345ec2]

const rows: readonly (readonly Traffic[])[] = [
  [coral, ivory, blue, teal, taxi, blue, truck, coral],
  [pickup, van, teal, taxi, fruitBus, ivory, taxi, truck],
  [blue, taxi, truck, teal, coral, blue, ivory, bus],
  [truck, coral, ivory, tanker, pickup, taxi, teal, van],
]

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
  hero: Ride
  private readonly templates = new Map<string, VehicleModel>()
  private readonly rest = new Map<THREE.Object3D, Rest>()
  private readonly shade = shadowStyle()

  constructor(scene: THREE.Scene, readonly junction: number, public car: number) {
    this.targets = buildCity(this.group, junction)

    const player = garage[car] ?? garage[0]
    this.hero = this.add([player.kind, player.color], 1.8, 30, 0, 0, 0)
    const laneSpeeds = junction === 1 ? [9.2, 10.0, 8.3, 10.1] : junction === 2 ? [11.6, 13.2, 10.8, 10.1] : [10.1, 11.5, 9.4, 8.8]
    const lanes = [5.4, 1.8, -1.8, -5.4]
    rows.forEach((line, lane) => {
      const speed = laneSpeeds[lane] * (lane < 2 ? 1 : -1)
      const at = lane === 0 ? 1.8 - speed * 1.98 : [-16, -20.5, -8.2, 5.3][lane]
      const row = line.map((spec, i): Traffic =>
        junction === 1 && (i + lane) % 4 === 2 ? (lane % 2 === 0 ? tanker : truck)
          : junction === 2 && lane === 3 && i === 4 ? truck
            : junction === 2 && (i + lane) % 3 === 2 ? (i % 2 === 0 ? taxi : coral) : spec)
      const rides = row.map(spec => this.add(spec, 0, lanes[lane], speed, 0))
      const middle = lane === 0 ? 2 : 3
      for (const direction of [-1, 1]) {
        let x = at
        for (let i = middle; i >= 0 && i < rides.length; i += direction) {
          if (i !== middle) {
            const gap = 2.6 + ((i + lane * 2) % 4) * .54
            x += direction * (gap + (rides[i].model.length + rides[i - direction].model.length) / 2)
          }
          rides[i].model.root.position.x = rides[i].start.x = x
        }
      }
    })
    this.add(junction === 2 ? teal : coral, -5.82, 20.9, 0, 0, Math.PI)
    this.add(teal, 5.93, 20.7, 0, 0, 0)
    this.add(taxi, -5.92, -15.5, 0, 0, Math.PI)
    this.add(blue, 5.86, -23.1, 0, 0, 0)
    scene.add(this.group)
    for (const { model } of this.rides) model.root.traverse(obj => this.remember(obj))
    for (const target of this.targets) this.remember(target.obj)
  }

  private add([kind, color]: Traffic, x: number, z: number, vx: number, vz: number, yaw?: number): Ride {
    const key = `${kind}:${color}`
    let template = this.templates.get(key)
    if (!template) {
      template = makeVehicle(kind, color)
      this.templates.set(key, template)
    }
    const model = cloneVehicle(template)
    model.root.position.set(x, model.height / 2, z)
    model.root.rotation.y = yaw ?? -Math.atan2(vx, -vz)
    const shadow = contact(this.shade, 0, -model.height / 2 + .018, 0, model.width * 1.58, model.length * 1.28)
    shadow.name = 'contact'
    model.root.add(shadow)
    this.group.add(model.root)
    const ride = { kind, model, velocity: new THREE.Vector3(vx, 0, vz), start: model.root.position.clone() }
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
    this.hero = this.add([player.kind, player.color], 1.8, 30, 0, 0, 0)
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
