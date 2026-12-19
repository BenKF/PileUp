import RAPIER from '@dimforge/rapier3d-compat'
import * as THREE from 'three'
import { garage, handling, junctions } from './catalog'
import { Control, type Hud } from './controls'
import { arrival } from './courses'
import { Effects } from './effects'
import { Run, STEP, type RunEvent } from './run'
import { Sound } from './sound'
import { Stage } from './stage'
import { View } from './view'

export { Control }
export type { Hud, Phase } from './controls'
export const physicsReady = RAPIER.init()

interface Popup {
  id: number
  at: THREE.Vector3
  text: string
  life: number
}

const { clamp, damp, lerp } = THREE.MathUtils

export class Game {
  readonly view: View
  stage: Stage
  private readonly effects: Effects
  private readonly sound = new Sound()
  private run?: Run
  private result?: Hud
  private controls = 0
  private blastQueued = false
  private blastHeld = false
  private tape: number[] = []
  private playback = false
  private paused = false
  private scouting = false
  private offset = 0
  private previewZone = 0
  private shakeOn = true
  private accumulator = 0
  private flash = 0
  private shake = 0
  private clock = 0
  private emitAt = 0
  private impactAt = -10
  private nextPopup = 0
  private readonly popups: Popup[] = []
  private readonly point = new THREE.Vector3()
  private readonly direction = new THREE.Vector3()
  private readonly eye = new THREE.Vector3()
  private readonly look = new THREE.Vector3()
  private readonly desiredEye = new THREE.Vector3()
  private readonly desiredLook = new THREE.Vector3()
  private lens = 45
  private aspect = 1

  constructor(canvas: HTMLCanvasElement, junction = 0, car = 0) {
    this.view = new View(canvas)
    this.stage = new Stage(this.view.scene, junctions[junction] ? junction : 0, garage[car] ? car : 0)
    this.effects = new Effects(this.view.scene)
    this.view.setTheme(this.stage.junction)
    this.view.resize()
    this.camera(0, true)
  }

  select(junction: number, car: number): void {
    const nextJunction = junctions[junction] ? junction : 0
    const nextCar = garage[car] ? car : 0
    const preview = this.scouting && !this.run
    this.lobby()
    if (this.stage.junction !== nextJunction) {
      this.offset = this.previewZone = 0
      this.stage.dispose()
      this.stage = new Stage(this.view.scene, nextJunction, nextCar)
    } else this.stage.selectCar(nextCar)
    this.scouting = preview
    this.posePreview()
    this.view.setTheme(nextJunction)
    this.camera(0, true)
  }

  private clearControls() {
    this.controls = 0
    this.blastQueued = this.blastHeld = false
  }

  private resetRun() {
    this.run?.dispose()
    this.run = undefined
    this.stage.reset()
    this.effects.clear()
    this.sound.stopVoices()
    this.clearControls()
    this.popups.length = 0
    this.accumulator = this.shake = this.flash = this.emitAt = 0
    this.impactAt = -10
    this.paused = false
    this.scouting = false
    this.sound.activity(true)
  }

  launch(): void {
    this.resetRun()
    this.tape = []
    this.result = undefined
    this.playback = false
    this.run = new Run(this.stage, this.offset)
    this.camera(0, true)
  }

  finish(): void {
    const run = this.run
    if (!this.paused && !this.playback && !this.result && run?.phase === 'crash' && run.blasted && run.left <= 6) run.finished = true
  }

  hold(control: Control, pressed: boolean): void {
    if (this.paused || this.playback) return
    if (control === Control.Blast) {
      if (pressed && !this.blastHeld) this.blastQueued = true
      this.blastHeld = pressed
    } else {
      this.controls = pressed ? this.controls | control : this.controls & ~control
    }
  }

  pause(paused: boolean): void {
    if (!this.run || (!this.playback && this.result)) return
    this.paused = paused
    this.clearControls()
    this.sound.activity(!paused)
  }

  lobby(): void {
    this.resetRun()
    this.tape = []
    this.playback = false
    this.result = undefined
    this.posePreview()
    this.camera(0, true)
  }

  replay(): void {
    if (!this.result || this.playback || !this.tape.length) return
    this.resetRun()
    this.playback = true
    this.run = new Run(this.stage, this.offset)
    this.camera(0, true)
  }

  finishReplay(): void {
    if (!this.playback) return
    this.playback = this.paused = false
    this.accumulator = 0
    this.clearControls()
    this.sound.stopVoices()
    this.sound.engine(0, false, false)
  }

  scout(): void {
    if (this.run) return
    this.scouting = !this.scouting
    this.posePreview()
    this.camera(0, true)
  }

  timing(step: number): void {
    if (this.run || !this.scouting) return
    this.offset = clamp(this.offset + Math.sign(step) * .25, 0, 8)
    this.posePreview()
  }

  zone(step: number): void {
    if (this.run || !this.scouting) return
    const count = this.stage.course.bands.length
    this.previewZone = THREE.MathUtils.euclideanModulo(this.previewZone + Math.sign(step), count)
    this.posePreview()
    this.camera(0, true)
  }

  private estimate(zone: number) {
    return arrival(this.stage.course, this.stage.course.bands[zone], handling[garage[this.stage.car].kind])
  }

  private posePreview() {
    this.stage.poseTraffic(this.offset + (this.scouting ? this.estimate(this.previewZone) : 0))
  }

  settings(sound: boolean, shake: boolean, performanceMode: boolean): void {
    this.sound.settings(sound)
    this.shakeOn = shake
    this.view.setPerformance(performanceMode)
  }

  gesture(): void {
    this.sound.gesture()
  }

  private event(e: RunEvent) {
    this.effects.event(e)
    if (e.kind === 'award') {
      const current = this.popups.find(p => p.life > .68 && p.at.distanceToSquared(e.at) < 2.4)
      if (current) {
        const value = Number(current.text.replace(/[^\d]/g, '')) + e.amount
        current.text = `+$${value.toLocaleString('en-US')}`
      } else {
        if (this.popups.length === 4) this.popups.shift()
        this.popups.push({ id: ++this.nextPopup, at: e.at.clone(), text: `+$${e.amount.toLocaleString('en-US')}`, life: 1 })
      }
    } else if (e.kind === 'impact') {
      this.shake = Math.max(this.shake, clamp(e.power * .021, .06, .66))
      this.flash = Math.max(this.flash, clamp((e.power - 7) / 55, 0, .42))
      if (this.clock - this.impactAt > .070) {
        this.impactAt = this.clock
        this.sound.impact(e.power)
      }
    } else if (e.kind === 'explosion') {
      this.shake = Math.max(this.shake, .84)
      this.flash = Math.max(this.flash, .78)
      this.sound.explosion()
    } else if (e.kind === 'charge') this.sound.charge()
    else if (e.kind === 'pickup') this.sound.pickup()
  }

  private emit(dt: number) {
    this.emitAt -= dt
    if (this.emitAt > 0) return
    const model = this.stage.hero.model
    if (this.run?.phase === 'crash') {
      this.emitAt = .16
      this.point.copy(model.root.position).y += model.height * .58
      this.effects.smoke(this.point, false)
      if (this.run.blasted) this.effects.fire(this.point)
      for (const ride of this.stage.rides) {
        const wreck = ride.model
        if (wreck === model || !wreck.root.visible || wreck.root.getObjectByName('contact')?.visible !== false) continue
        this.point.copy(wreck.root.position).y += wreck.height * .58
        this.effects.smoke(this.point, false)
        if (this.run.burning.has(ride)) this.effects.fire(this.point)
      }
      return
    }
    const nitro = !!this.run?.boosting
    this.emitAt = nitro ? .036 : this.run ? .092 : .25
    this.direction.set(0, 0, 1).applyQuaternion(model.root.quaternion)
    for (const side of [-1, 1]) {
      this.point.set(side * model.width * .29, -model.height * .27, model.length / 2 + (nitro ? .14 : .27))
      model.root.localToWorld(this.point)
      if (nitro) this.effects.nitro(this.point, this.direction)
      else this.effects.smoke(this.point, true)
    }
  }

  private camera(dt: number, snap = false) {
    const camera = this.view.camera
    const at = this.stage.hero.model.root.position
    const portrait = Math.max(0, 1.5 / camera.aspect - 1)
    const run = this.run
    let fov: number
    let rate = 4.4
    if (!run) {
      fov = this.view.readyPose(at, this.desiredEye, this.desiredLook, this.stage.hero.kind)
      if (this.scouting) {
        const z = lerp([5, 11, -8, 5, 0][this.stage.junction], this.stage.course.bands[this.previewZone].z, .40)
        this.desiredEye.set(0, 73 + portrait * 16, z + 27)
        this.desiredLook.set(0, 0, z)
        fov = 57 + Math.min(9, portrait * 5)
      }
    } else if (run.phase === 'drive') {
      const speed = clamp(run.speed / 30, 0, 1)
      const lift = Math.max(0, at.y - this.stage.hero.model.height / 2)
      const van = this.stage.hero.kind === 'van'
      const underpass = this.stage.deck && lift < 2.8 && at.z < 16 && at.z > -16
      fov = lerp(53, 62, speed) + Math.min(11, portrait * 7)
      this.desiredEye.set(at.x * .95 + (this.playback ? 2.15 : 0),
        underpass ? 3.5 : (this.playback ? 7.1 : 4.7) + portrait * .40 + lift + (van ? 1 : 0),
        at.z + (this.playback ? 8.1 : lerp(8.65, 6.65, speed)) + portrait * 1.30 + (van ? 1.05 : 0))
      this.desiredLook.set(at.x, 1.02 + lift * .59 + (van ? .64 : 0), at.z - 4)
      rate = 10
    } else {
      const anchor = run.blasted ? run.impact : at
      const z = lerp(clamp(run.focus.z, anchor.z - 23, anchor.z + 17), anchor.z, run.blasted ? .33 : .48)
      const x = lerp(clamp(run.focus.x, anchor.x - 17, anchor.x + 17), anchor.x, run.blasted ? .36 : .48)
      const surface = run.impactSurface, bounds = this.stage.course.half - 1.25
      const widen = run.blasted ? 5 + Math.min(7, run.impact.distanceTo(run.focus) * .23) : 0
      this.desiredEye.set(clamp(x * .79 + (this.playback ? 4.2 : -2.2), -bounds, bounds),
        surface + (this.playback ? 16 : 13.5) + widen + portrait * 1.45, z + 12 + widen * .60 + portrait * 1.7)
      if (this.stage.deck && surface === 0 && z < -8) this.desiredEye.z = Math.min(-8, this.desiredEye.z)
      this.desiredLook.set(x, 1.18 + surface, z - 1.25)
      fov = 53 + Math.min(15, portrait * 7)
      rate = 3.9
    }
    const t = snap ? 1 : 1 - Math.exp(-rate * dt)
    this.eye.lerp(this.desiredEye, t)
    this.look.lerp(this.desiredLook, t)
    this.view.followSun(!run && !this.scouting ? at : this.look)
    this.lens = snap ? fov : damp(this.lens, fov, rate, dt)
    camera.position.copy(this.eye)
    if (this.shakeOn && this.shake > .002) {
      camera.position.x += Math.sin(this.clock * 67.3) * this.shake * .53
      camera.position.y += Math.cos(this.clock * 83.7) * this.shake * .32
      camera.position.z += Math.sin(this.clock * 53.2) * this.shake * .29
    }
    camera.lookAt(this.look)
    camera.fov = this.lens
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    if (this.stage.deck) {
      const deckY = 5.4, deckHalf = this.stage.course.bands[0].half
      const line = (deckY - this.look.y) / (camera.position.y - this.look.y)
      const occluded = run && at.y < deckY && (
        (line > 0 && line < 1 && Math.abs(lerp(this.look.z, camera.position.z, line)) < deckHalf + .7) ||
        (camera.position.y > deckY - .94 && camera.position.y < deckY + .27 && Math.abs(camera.position.z) < deckHalf + .33)
      )
      this.stage.deck.visible = !occluded
      run?.deckTraffic(!occluded)
    }
  }

  update(dt: number): void {
    this.view.resize()
    if (this.paused) return
    dt = clamp(Number.isFinite(dt) ? dt : 0, 0, .15)
    this.clock += dt
    this.shake *= Math.exp(-dt * 6.2)
    this.flash *= Math.exp(-dt * 5.8)
    for (let i = this.popups.length - 1; i >= 0; i--) {
      this.popups[i].life -= dt / 1.42
      if (this.popups[i].life <= 0) this.popups.splice(i, 1)
    }

    const run = this.run
    const moving = run && (!this.result || this.playback)
    if (moving) {
      this.accumulator += dt * (run.slowTicks > 0 ? .28 : 1)
      while (this.accumulator + 1e-10 >= STEP && !run.finished && (!this.playback || run.tick < this.tape.length)) {
        const mask = this.playback ? this.tape[run.tick] : this.controls | (this.blastQueued ? Control.Blast : 0)
        if (!this.playback) this.tape.push(mask)
        this.blastQueued = false
        run.step(mask)
        this.accumulator -= STEP
        for (const e of run.events) this.event(e)
        run.events.length = 0
      }
    }
    if (moving || !run) this.emit(dt)
    this.stage.prizes.update(this.clock, run?.collected, this.scouting, run?.phase === 'crash')
    this.effects.update(dt)
    const aspectChanged = this.aspect !== this.view.camera.aspect
    this.aspect = this.view.camera.aspect
    if (!this.result || this.playback) this.camera(dt, aspectChanged && !run)

    const finished = moving && (run.finished || (this.playback && run.tick === this.tape.length))
    if (finished) {
      if (this.playback) this.finishReplay()
      else {
        this.result = { ...this.snapshot(), phase: 'results', flash: 0, player: null, popups: [] }
        this.clearControls()
        this.sound.results(run.vehicles > 0 || run.propertyDamage > 0)
      }
    }
    this.sound.engine(run?.speed ?? 0, !!run?.boosting, !!run && (!this.result || this.playback) && run.phase === 'drive')
  }

  render(): void {
    this.run?.flushGeometry()
    this.effects.draw()
    this.view.render()
  }

  snapshot(): Hud {
    if (this.result && !this.playback) return { ...this.result, popups: [...this.result.popups] }
    const run = this.run
    const { x: heroX, z: heroZ } = this.stage.hero.model.root.position
    const bands = this.stage.course.bands
    const roundabout = this.stage.junction === 4
    const distance = roundabout ? Math.hypot(heroX, heroZ) : heroZ
    const next = roundabout ? bands.reduce((zone, band, i) => distance <= band.half ? i : zone, 0)
      : bands.findIndex(b => heroZ >= b.z - b.half)
    const zone = run ? (next < 0 ? bands.length - 1 : next) : this.previewZone
    const radar: Hud['radar'] = []
    if (run?.phase === 'drive') for (const ride of this.stage.rides) {
      if (ride === this.stage.hero) continue
      const { root, length, width, height } = ride.model
      const { x, y, z } = root.position
      if (Math.abs(x) > 33 || z - heroZ < -63 || z - heroZ > 7) continue
      const angle = ride.trip ? Math.atan2(-ride.velocity.x, -ride.velocity.z) : root.rotation.y
      radar.push({ x, z, angle, length, width, heavy: length > 7.5, elevated: y - height / 2 > 4.4 })
    }
    let player: Hud['player'] = null
    if (run?.phase === 'crash' && !run.blasted) {
      const hero = this.stage.hero.model
      this.point.copy(hero.root.position).y += hero.height * .60
      this.point.project(this.view.camera)
      if (Math.abs(this.point.x) <= .94 && Math.abs(this.point.y) <= .9 && Math.abs(this.point.z) <= 1) {
        player = { x: (this.point.x + 1) * 50, y: (1 - this.point.y) * 50 }
      }
    }
    const popups: Hud['popups'] = []
    for (const item of this.popups) {
      this.point.copy(item.at).project(this.view.camera)
      if (this.point.z > 1 || this.point.z < -1 || Math.abs(this.point.x) > 1.25 || Math.abs(this.point.y) > 1.15) continue
      const x = clamp((this.point.x + 1) * 50, 12, 88)
      let y = clamp((1 - this.point.y) * 50 - (1 - item.life) * 10, 15, 77)
      for (let i = 0; i < 4; i++) {
        const overlapsPlayer = player && Math.abs(player.x - x) < 11 && Math.abs(player.y - 4 - y) < 6
        if (!overlapsPlayer && !popups.some(p => Math.abs(p.x - x) < 14 && Math.abs(p.y - y) < 6)) break
        y -= 6
      }
      popups.push({ id: item.id, x, y, text: item.text, life: item.life })
    }
    let aim: Hud['aim'] = null
    if (this.scouting && !run) {
      const band = bands[zone]
      const portTurn = this.stage.junction === 1 && zone === 0
      const cx = portTurn ? -10 : 0
      const w = portTurn ? 6.8 : roundabout ? band.half : Math.min(12, this.stage.course.half + .8)
      const y = band.deck ?? 0, camera = this.view.camera
      const point = this.point.set(cx - w, y, band.z - band.half - .5).project(camera)
      const left = (point.x + 1) * 50, top = (1 - point.y) * 50
      point.set(cx + w, y, band.z + band.half + .5).project(camera)
      aim = { left, top, width: (1 + point.x) * 50 - left, height: (1 - point.y) * 50 - top }
    }
    return {
      phase: run?.phase ?? 'ready', paused: this.paused, replay: this.playback, scouting: this.scouting,
      junction: this.stage.junction, car: this.stage.car,
      score: run?.score ?? 0, vehicleDamage: run?.vehicleDamage ?? 0, propertyDamage: run?.propertyDamage ?? 0,
      bonus: run?.bonus ?? 0, vehicles: run?.vehicles ?? 0, explosions: run?.explosions ?? 0, chain: run?.chain ?? 0,
      bestChain: run?.bestChain ?? 0, multiplier: run?.multiplier ?? 1, speed: Math.round((run?.speed ?? 0) * 3.6),
      boost: run?.boost ?? 1, charge: run?.charge ?? 0, blasted: run?.blasted ?? false,
      braking: run?.braking ?? false, boosting: run?.boosting ?? false, pickups: run?.collected.size ?? 0,
      bigBlast: run?.bigBlast ?? false, doubleActive: run?.doubleActive ?? false, jumps: run?.jumps ?? 0,
      zone, offset: run?.offset ?? this.offset, arrival: this.estimate(zone), meters: Math.max(0, Math.ceil(distance - bands[zone].z - bands[zone].half)),
      heroX, heroZ, collected: run ? Array.from(run.collected) : [], radar, aim,
      left: run?.left ?? 12, message: run?.message ?? '', flash: this.flash, player, popups,
    }
  }

  dispose(): void {
    this.resetRun()
    this.sound.dispose()
    this.effects.dispose()
    this.stage.dispose()
    this.view.dispose()
  }
}
