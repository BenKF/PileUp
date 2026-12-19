import RAPIER from '@dimforge/rapier3d-compat'
import * as THREE from 'three'
import { garage, junctions } from './catalog'
import { Control, type Hud } from './controls'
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
    this.lobby()
    if (this.stage.junction !== nextJunction) {
      this.stage.dispose()
      this.stage = new Stage(this.view.scene, nextJunction, nextCar)
    } else this.stage.selectCar(nextCar)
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
    this.camera(0, true)
    this.run = new Run(this.stage)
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
    this.camera(0, true)
  }

  replay(): void {
    if (!this.result || this.playback || !this.tape.length) return
    this.resetRun()
    this.playback = true
    this.run = new Run(this.stage)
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
    if (!this.run) this.scouting = !this.scouting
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
        this.desiredEye.set(1, 32 + portrait * 3.0, 21 + portrait * .8)
        this.desiredLook.set(0, 0, 4)
        fov = 47 + Math.min(14, portrait * 7)
        rate = 2.7
      }
    } else if (run.phase === 'drive') {
      const speed = clamp(run.speed / 30, 0, 1)
      const lift = Math.max(0, at.y - this.stage.hero.model.height / 2)
      const van = this.stage.hero.kind === 'van'
      fov = lerp(49, 58, speed) + Math.min(13, portrait * 8)
      this.desiredEye.set(this.playback ? clamp(2.9 + at.x * .55, -4.7, 5.4) : clamp(at.x * .83, -5.9, 5.9),
        (this.playback ? 7.4 : 3.38) + portrait * .40 + lift + (van ? .8 : 0),
        at.z + (this.playback ? 9.7 : 7.8) + portrait * 1.35 + (van ? .65 : 0))
      this.desiredLook.set(at.x, .85 + lift * .48 + (van ? .64 : 0), at.z - (this.playback ? 3.8 : 2.35))
      rate = 7.0
    } else {
      const z = lerp(clamp(run.focus.z, -13, 23), clamp(at.z, -14, 20), .18)
      const x = lerp(clamp(run.focus.x, -14, 14), clamp(at.x, -10, 10), .16)
      const widen = run.blasted ? 3.8 : 0
      this.desiredEye.set(clamp(x * .40 + (this.playback ? 4.6 : -2.7), -5.3, 5.4),
        (this.playback ? 14.8 : 11.55) + widen + portrait * 1.25, z + 11.8 + widen * .60 + portrait * 1.8)
      this.desiredLook.set(x * .70, 1.12, z - 1.25)
      fov = 53 + Math.min(15, portrait * 7)
      rate = 3.9
    }
    const t = snap ? 1 : 1 - Math.exp(-rate * dt)
    this.eye.lerp(this.desiredEye, t)
    this.look.lerp(this.desiredLook, t)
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
    this.effects.update(dt)
    const aspectChanged = this.aspect !== this.view.camera.aspect
    this.aspect = this.view.camera.aspect
    if (!this.result || this.playback) this.camera(dt, aspectChanged && !run && !this.scouting)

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
    return {
      phase: run?.phase ?? 'ready', paused: this.paused, replay: this.playback, scouting: this.scouting,
      junction: this.stage.junction, car: this.stage.car,
      score: run?.score ?? 0, vehicleDamage: run?.vehicleDamage ?? 0, propertyDamage: run?.propertyDamage ?? 0,
      bonus: run?.bonus ?? 0, vehicles: run?.vehicles ?? 0, explosions: run?.explosions ?? 0, chain: run?.chain ?? 0,
      bestChain: run?.bestChain ?? 0, multiplier: run?.multiplier ?? 1, speed: Math.round((run?.speed ?? 0) * 3.6),
      boost: run?.boost ?? 1, charge: run?.charge ?? 0, blasted: run?.blasted ?? false,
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
