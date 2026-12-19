import { useEffect, useState, type ReactNode } from 'react'
import {
  ArrowRight, Bomb, Camera, CarFront, ChevronRight, Flag, Gauge, Maximize, Minimize, Play,
  RotateCcw, Settings, Trophy, Vibrate, Volume2, Warehouse, Zap,
} from 'lucide-react'
import { junctions } from '../game/catalog'
import type { Hud } from '../game/controls'
import { Action, cash, Key, medalClass, medals, Medals, Modal, plural, Slant } from './parts'
import type { SettingsState } from './storage'

export function HelpDialog({ junction, close }: { junction: number; close: () => void }) {
  const event = junctions[junction]
  return <Modal title="How to play" label="Driver briefing" onClose={close}>
    <p className="modal-intro">Launch into cross traffic. The more damage your chain reaction causes, the higher your medal.</p>
    <div className="help-steps">
      <section><Gauge /><div><h2>Line up the hit</h2><p>Press <Key>Space</Key> to launch. Steer with <Key>A</Key> <Key>D</Key> or the arrow keys. Hold <Key>Shift</Key> for boost.</p></div></section>
      <section><Bomb /><div><h2>Detonate the wreck</h2><p>Steer after impact to nudge your car. When the blast meter is full, press <Key>Space</Key> for one shockwave.</p></div></section>
      <section><Zap /><div><h2>Keep the chain going</h2><p>Damage different vehicles in quick succession to raise the multiplier. Tankers and fuel pumps can trigger more blasts.</p></div></section>
    </div>
    <p className="help-touch">On touch screens, hold the steer and boost buttons. Tap Detonate when charged. <Key>R</Key> retries, <Key>Esc</Key> pauses.</p>
    <p className="help-touch">Earn gold at any junction to unlock the Ram Van.{junction === 2 && ' Take the stunt ramp for a jump bonus, or steer left to bypass it.'}</p>
    <div className="help-target"><div className="eyebrow"><Trophy /> {event.name} targets</div><Medals targets={event.targets} /></div>
    <div className="modal-actions"><Action label="Back to garage" onClick={close} data-initial-focus>Back <ChevronRight /></Action></div>
  </Modal>
}

export function PauseDialog({ close, retry, settings, garage }: { close: () => void; retry: () => void; settings: () => void; garage: () => void }) {
  return <Modal title="Paused" label="Pit stop" className="small-modal" onClose={close}>
    <div className="pause-actions">
      <Action label="Resume" onClick={close} data-initial-focus><Play /> Resume</Action>
      <Slant label="Retry" onClick={retry}><RotateCcw /> Retry</Slant>
      <Slant label="Settings" onClick={settings}><Settings /> Settings</Slant>
      <Slant label="Garage" onClick={garage}><Warehouse /> Garage</Slant>
    </div>
  </Modal>
}

export function SettingsDialog({ settings, change, close }:
  { settings: SettingsState; change: (key: keyof SettingsState) => void; close: () => void }) {
  const [fullscreen, setFullscreen] = useState(!!document.fullscreenElement)
  useEffect(() => {
    const changed = () => setFullscreen(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', changed)
    return () => document.removeEventListener('fullscreenchange', changed)
  }, [])

  function toggleFullscreen() {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {})
    else void document.documentElement.requestFullscreen?.().catch(() => {})
  }

  const options: { key: keyof SettingsState; label: string; detail: string; icon: ReactNode }[] = [
    { key: 'sound', label: 'Audio', detail: 'Engine, collisions and explosion effects.', icon: <Volume2 /> },
    { key: 'shake', label: 'Camera shake', detail: 'Impact shake and flashes.', icon: <Vibrate /> },
    { key: 'performance', label: 'Performance mode', detail: 'Lower render resolution and no real-time shadows.', icon: <Gauge /> },
  ]
  return <Modal title="Settings" label="Game options" className="small-modal" onClose={close}>
    <div className="settings-list">{options.map(({ key, label, detail, icon }) => <button key={key} type="button" role="switch"
      title={label} aria-label={label} aria-checked={settings[key]} className="setting" onClick={() => change(key)}>
      {icon}<span><strong>{label}</strong><small>{detail}</small></span><b className="switch">{settings[key] ? 'On' : 'Off'}</b>
    </button>)}
      {document.fullscreenEnabled && <button type="button" className="setting" aria-label={fullscreen ? 'Exit fullscreen' : 'Fullscreen'}
        title={fullscreen ? 'Exit fullscreen' : 'Fullscreen'} onClick={toggleFullscreen}>{fullscreen ? <Minimize /> : <Maximize />}
        <span><strong>{fullscreen ? 'Exit fullscreen' : 'Fullscreen'}</strong><small>Use the entire display.</small></span><ChevronRight />
      </button>}
    </div>
    <div className="modal-actions"><Action label="Done" onClick={close} data-initial-focus>Done <ChevronRight /></Action></div>
  </Modal>
}

export function ResultsDialog({ hud, best, fresh, unlocked, launch, replay, garage, next }:
  { hud: Hud; best: number; fresh: boolean; unlocked: boolean; launch: () => void; replay: () => void; garage: () => void; next: () => void }) {
  const event = junctions[hud.junction]
  const medal = event.targets.reduce((result, target, i) => hud.score >= target ? i : result, -1)
  const goal = medal + 1
  return <Modal title="Run complete" label={event.name} className="result-modal">
    <div className="result-ranking">
      <span className={`result-medal ${medalClass[medal] ?? ''}`}><Trophy /> {medal < 0 ? 'No medal' : medals[medal]}</span>
      {fresh ? <span className="gold new-best"><Flag /> New best!</span> : <span className="result-best">Best <b>{cash(best)}</b></span>}
    </div>
    <div className="final-score digits">{cash(hud.score)}</div>
    <div className="result-breakdown">
      <div>Vehicle damage <b>{cash(hud.vehicleDamage)}</b></div>
      <div>Property damage <b>{cash(hud.propertyDamage)}</b></div>
      <div>Bonuses <b>{cash(hud.bonus)}</b></div>
    </div>
    <div className="result-stats">
      <span><CarFront /><b className="digits">{hud.vehicles}</b> {plural(hud.vehicles, 'vehicle')}</span>
      <span><Zap /><b className="digits">{hud.bestChain}</b> Best chain</span>
      <span><Bomb /><b className="digits">{hud.explosions}</b> {plural(hud.explosions, 'explosion')}</span>
    </div>
    {unlocked && <div className="reward"><CarFront /> Ram Van unlocked</div>}
    <div className="result-goal"><Trophy /> {goal > 2 ? <>Gold target cleared</> : <>Next: {medals[goal]} <b>{cash(event.targets[goal])}</b></>}</div>
    <div className="modal-actions results-actions">
      <Action label="Retry" onClick={launch} data-initial-focus><RotateCcw /> Retry <Key>R</Key></Action>
      <Slant label="Replay" onClick={replay}><Camera /> Replay</Slant>
      <Slant label="Garage" onClick={garage}><Warehouse /> Garage</Slant>
      <Slant label="Next junction" onClick={next}>Next junction <ArrowRight /></Slant>
    </div>
  </Modal>
}
