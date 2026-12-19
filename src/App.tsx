import { useCallback, useEffect, useRef, useState } from 'react'
import { junctions, vehicleCount } from './game/catalog'
import { Control } from './game/controls'
import type { Game, Hud } from './game/game'
import { HelpDialog, PauseDialog, ResultsDialog, SettingsDialog } from './ui/Dialogs'
import { Lobby, PlayHud, type HudActions } from './ui/Hud'
import { Logo } from './ui/Logo'
import { Action } from './ui/parts'
import { persist, readSave, type SettingsState } from './ui/storage'

type Panel = 'help' | 'settings' | 'pause' | null
const heldControls = [Control.Left, Control.Right, Control.Boost, Control.Brake] as const
const drivingKeys: Record<string, Control> = {
  KeyA: Control.Left, ArrowLeft: Control.Left, KeyD: Control.Right, ArrowRight: Control.Right,
  ShiftLeft: Control.Boost, ShiftRight: Control.Boost, KeyW: Control.Boost, ArrowUp: Control.Boost,
  KeyS: Control.Brake, ArrowDown: Control.Brake,
}
const wrap = (index: number, count: number) => ((index % count) + count) % count
const playing = (hud: Hud | undefined) => hud?.phase === 'drive' || hud?.phase === 'crash'

export default function App() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const game = useRef<Game>(null)
  const latest = useRef<Hud | undefined>(undefined)
  const panelRef = useRef<Panel>(null)
  const fromPause = useRef(false)
  const pressed = useRef(new Map<string, Control>())
  const dirty = useRef(true)
  const scored = useRef(false)
  const [save, setSave] = useState(readSave)
  const saved = useRef(save)
  const [hud, setHud] = useState<Hud>()
  const [panel, setPanel] = useState<Panel>(null)
  const [fresh, setFresh] = useState(false)
  const [ramUnlocked, setRamUnlocked] = useState(false)
  const [error, setError] = useState(false)

  const saveValue = useCallback((next: typeof save) => {
    saved.current = next
    setSave(next)
    persist(next)
  }, [])

  const publish = useCallback((next: Hud) => {
    latest.current = next
    if (next.phase === 'results' && !next.replay && !scored.current) {
      scored.current = true
      const best = saved.current.best
      if (next.score > best[next.junction]) {
        const scores = [...best]
        scores[next.junction] = next.score
        const vanUnlocked = saved.current.vanUnlocked || next.score >= junctions[next.junction].targets[2]
        if (vanUnlocked && !saved.current.vanUnlocked) setRamUnlocked(true)
        saveValue({ ...saved.current, best: scores, vanUnlocked })
        setFresh(true)
      }
    }
    setHud(next)
  }, [saveValue])

  const refresh = useCallback(() => {
    dirty.current = true
    if (game.current) publish(game.current.snapshot())
  }, [publish])

  useEffect(() => {
    let closed = false, raf = 0, last = 0, ui = 0
    let width = 0, height = 0, pixelRatio = 0
    import('./game/game').then(async ({ Game, physicsReady }) => {
      await physicsReady
      if (closed) return
      const scene = new Game(canvas.current!)
      game.current = scene
      const { sound, shake, performance } = saved.current.settings
      scene.settings(sound, shake, performance)
      scene.update(0)
      scene.render()
      publish(scene.snapshot())

      const frame = (now: number) => {
        raf = requestAnimationFrame(frame)
        const surface = scene.view.canvas
        const resized = width !== surface.clientWidth || height !== surface.clientHeight || pixelRatio !== devicePixelRatio
        const current = latest.current
        const locked = current?.paused || current?.phase === 'results'
        if (document.hidden || (locked && !dirty.current && !resized)) { last = now; return }
        if (current?.phase === 'ready' && last && now - last < 41 && !dirty.current && !resized) return
        const dt = last ? (now - last) / 1000 : 0
        last = now
        width = surface.clientWidth
        height = surface.clientHeight
        pixelRatio = devicePixelRatio
        scene.update(locked ? 0 : dt)
        scene.render()
        if ((current?.phase !== 'ready' && now - ui >= 42) || dirty.current || resized) {
          ui = now
          dirty.current = false
          publish(scene.snapshot())
        }
      }
      raf = requestAnimationFrame(frame)
    }).catch(reason => {
      if (!closed) {
        console.error('PILEUP could not start', reason)
        setError(true)
      }
    })
    return () => {
      closed = true
      cancelAnimationFrame(raf)
      game.current?.dispose()
      game.current = null
    }
  }, [publish])

  const setDialog = useCallback((next: Panel) => {
    panelRef.current = next
    setPanel(next)
  }, [])

  const applyHeld = useCallback(() => {
    const active = [...pressed.current.values()]
    for (const control of heldControls) game.current?.hold(control, active.includes(control))
  }, [])

  const hold = useCallback((control: Control, key: string, down: boolean) => {
    if (down && (panelRef.current || latest.current?.replay || latest.current?.paused)) return
    if (down) pressed.current.set(key, control)
    else pressed.current.delete(key)
    applyHeld()
  }, [applyHeld])

  const clearHeld = useCallback(() => {
    pressed.current.clear()
    applyHeld()
  }, [applyHeld])

  const launch = useCallback(() => {
    const scene = game.current
    if (!scene) return
    scored.current = false
    setFresh(false)
    setRamUnlocked(false)
    setDialog(null)
    scene.gesture()
    scene.launch()
    applyHeld()
    refresh()
  }, [applyHeld, refresh, setDialog])

  const pick = useCallback((junctionStep: number, carStep: number) => {
    const scene = game.current
    if (!scene) return
    clearHeld()
    setDialog(null)
    setFresh(false)
    setRamUnlocked(false)
    const { junction, car } = scene.stage
    scene.select(wrap(junction + junctionStep, junctions.length), wrap(car + carStep, vehicleCount(saved.current.vanUnlocked)))
    refresh()
  }, [clearHeld, refresh, setDialog])

  const garageView = useCallback(() => {
    clearHeld()
    setDialog(null)
    setFresh(false)
    setRamUnlocked(false)
    game.current?.lobby()
    refresh()
  }, [clearHeld, refresh, setDialog])

  const scout = useCallback(() => { game.current?.scout(); refresh() }, [refresh])
  const timing = useCallback((step: number) => { game.current?.timing(step); refresh() }, [refresh])
  const zone = useCallback((step: number) => { game.current?.zone(step); refresh() }, [refresh])
  const help = useCallback(() => { clearHeld(); setDialog('help') }, [clearHeld, setDialog])
  const settings = useCallback(() => {
    clearHeld()
    fromPause.current = panelRef.current === 'pause'
    setDialog('settings')
  }, [clearHeld, setDialog])

  const change = useCallback((key: keyof SettingsState) => {
    const previous = saved.current
    const next = { ...previous.settings, [key]: !previous.settings[key] }
    game.current?.settings(next.sound, next.shake, next.performance)
    if (key === 'sound' && next.sound) game.current?.gesture()
    saveValue({ ...previous, settings: next })
    refresh()
  }, [refresh, saveValue])

  const mute = useCallback(() => change('sound'), [change])

  const pause = useCallback(() => {
    if (!playing(latest.current) || panelRef.current) return
    clearHeld()
    game.current?.pause(true)
    setDialog('pause')
    refresh()
  }, [clearHeld, refresh, setDialog])

  const close = useCallback(() => {
    const active = panelRef.current
    if (active === 'settings' && fromPause.current) {
      fromPause.current = false
      setDialog('pause')
    } else {
      clearHeld()
      setDialog(null)
      if (active === 'pause') game.current?.pause(false)
      refresh()
    }
  }, [clearHeld, refresh, setDialog])

  const detonate = useCallback(() => {
    if (latest.current?.phase !== 'crash' || latest.current.charge < 1) return
    game.current?.hold(Control.Blast, true)
    game.current?.hold(Control.Blast, false)
  }, [])

  const finish = useCallback(() => {
    game.current?.finish()
    game.current?.update(0)
    refresh()
  }, [refresh])

  const replay = useCallback(() => {
    clearHeld()
    game.current?.replay()
    refresh()
  }, [clearHeld, refresh])

  const skip = useCallback(() => {
    clearHeld()
    game.current?.finishReplay()
    refresh()
  }, [clearHeld, refresh])

  useEffect(() => {
    const keydown = (event: KeyboardEvent) => {
      const current = latest.current
      if (!current || event.altKey || event.ctrlKey || event.metaKey) return
      const { code } = event
      if (event.repeat) {
        if (!panelRef.current && (code in drivingKeys || code === 'Space' || /^Key[MRV]$/.test(code))) event.preventDefault()
        return
      }
      if (code === 'Escape') {
        if (panelRef.current) close()
        else if (current.replay) skip()
        else if (playing(current)) pause()
        else if (current.scouting) scout()
        else if (current.phase === 'results') garageView()
        else return
        event.preventDefault()
        return
      }
      if (panelRef.current) return
      if (code === 'KeyM') mute()
      else if (code === 'KeyV' && current.phase === 'ready') scout()
      else if (current.scouting && (code === 'KeyQ' || code === 'KeyE')) timing(code === 'KeyQ' ? -1 : 1)
      else if (current.scouting && (code === 'ArrowLeft' || code === 'ArrowRight')) zone(code === 'ArrowLeft' ? -1 : 1)
      else if (current.replay) return
      else if (code === 'KeyR' && current.phase !== 'ready') launch()
      else if (code === 'Space') {
        if (current.phase === 'ready' || current.phase === 'results') launch()
        else detonate()
      } else if (code in drivingKeys && current.phase !== 'results') hold(drivingKeys[code], `key:${code}`, true)
      else return
      event.preventDefault()
    }
    const keyup = (event: KeyboardEvent) => {
      if (event.code in drivingKeys) hold(drivingKeys[event.code], `key:${event.code}`, false)
    }
    const pointerEnd = (event: PointerEvent) => {
      const key = `pointer:${event.pointerId}`
      const control = pressed.current.get(key)
      if (control !== undefined) hold(control, key, false)
    }
    const blur = () => { clearHeld(); pause() }
    const visibility = () => { if (document.hidden) blur() }
    window.addEventListener('keydown', keydown)
    window.addEventListener('keyup', keyup)
    window.addEventListener('pointerup', pointerEnd)
    window.addEventListener('pointercancel', pointerEnd)
    window.addEventListener('blur', blur)
    document.addEventListener('visibilitychange', visibility)
    return () => {
      window.removeEventListener('keydown', keydown)
      window.removeEventListener('keyup', keyup)
      window.removeEventListener('pointerup', pointerEnd)
      window.removeEventListener('pointercancel', pointerEnd)
      window.removeEventListener('blur', blur)
      document.removeEventListener('visibilitychange', visibility)
    }
  }, [clearHeld, close, detonate, garageView, hold, launch, mute, pause, scout, skip, timing, zone])

  const actions: HudActions = { launch, scout, timing, zone, help, settings, mute, pause, detonate, finish, skip, pick, hold }
  const { sound, shake } = save.settings
  return <main className="game">
    <canvas ref={canvas} aria-label="Pileup, a voxel crash game" />
    {!hud && <div className="startup" role={error ? 'alert' : 'status'}>
      <Logo />
      {error ? <><h1>Could not start the game</h1><p>PILEUP requires a browser with WebGL 2 and hardware acceleration.</p>
        <Action label="Reload" onClick={() => window.location.reload()}>Reload</Action></>
        : <div className="starting"><i />Starting engines</div>}
    </div>}
    {hud?.phase === 'ready' && <Lobby hud={hud} best={save.best[hud.junction]} cars={vehicleCount(save.vanUnlocked)} sound={sound} actions={actions} />}
    {hud && playing(hud) && <PlayHud hud={hud} sound={sound} shake={shake} actions={actions} />}
    {hud && panel === 'help' && <HelpDialog junction={hud.junction} close={close} />}
    {panel === 'settings' && <SettingsDialog close={close} settings={save.settings} change={change} />}
    {panel === 'pause' && <PauseDialog close={close} retry={launch} settings={settings} garage={garageView} />}
    {hud?.phase === 'results' && !panel && <ResultsDialog hud={hud} best={save.best[hud.junction]} fresh={fresh}
      unlocked={ramUnlocked} launch={launch} replay={replay} garage={garageView} next={() => pick(1, 0)} />}
  </main>
}
