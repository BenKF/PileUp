import type { ButtonHTMLAttributes, CSSProperties } from 'react'
import {
  ArrowLeft, Binoculars, Bomb, CarFront, ChevronLeft, ChevronRight, CircleHelp, CircleStop, Crosshair, Flag, MapPin, Pause,
  RotateCcw, Settings, Timer, Trophy, Volume2, VolumeX, Zap,
} from 'lucide-react'
import { garage, junctions } from '../game/catalog'
import { Control, type Hud } from '../game/controls'
import { courses } from '../game/courses'
import { Logo } from './Logo'
import { Action, cash, Chevrons, Key, medalClass, medals, plural, Slant } from './parts'
import { Approach, Radar } from './Radar'

export interface HudActions {
  launch: () => void
  scout: () => void
  timing: (step: number) => void
  zone: (step: number) => void
  help: () => void
  settings: () => void
  mute: () => void
  pause: () => void
  detonate: () => void
  finish: () => void
  skip: () => void
  pick: (junctionStep: number, carStep: number) => void
  hold: (control: Control, key: string, down: boolean) => void
}

function Index({ item, count }: { item: number; count: number }) {
  return <span className="index">{String(item + 1).padStart(2, '0')} <em>/ {String(count).padStart(2, '0')}</em></span>
}

function SoundButton({ sound, mute }: { sound: boolean; mute: () => void }) {
  return <Slant label={sound ? 'Mute sound' : 'Unmute sound'} className="icon" onClick={mute}>
    {sound ? <Volume2 /> : <VolumeX />}
  </Slant>
}

function PickerArrows({ name, change }: { name: string; change: (step: number) => void }) {
  return <div className="arrows">
    <Slant label={`Previous ${name}`} className="icon" onClick={() => change(-1)}><ChevronLeft /></Slant>
    <Slant label={`Next ${name}`} className="icon" onClick={() => change(1)}><ChevronRight /></Slant>
  </div>
}

function Blocks({ filled, count }: { filled: number; count: number }) {
  return <span className="blocks" aria-hidden="true">{Array.from({ length: count }, (_, i) =>
    <i key={i} style={{ '--fill': Math.max(0, Math.min(1, filled - i)) } as CSSProperties} />,
  )}</span>
}

export function Lobby({ hud, best, cars, sound, actions }: { hud: Hud; best: number; cars: number; sound: boolean; actions: HudActions }) {
  const event = junctions[hud.junction]
  const car = garage[hud.car]
  const bands = courses[hud.junction].bands
  return <section className={`overlay ready${hud.scouting ? ' scouting' : ''}`} aria-label={hud.scouting ? 'Traffic scout' : 'Garage'}>
    {hud.scouting && hud.aim && <div className="scout-aim" aria-hidden="true" style={{
      left: `${hud.aim.left}%`, top: `${hud.aim.top}%`, width: `${hud.aim.width}%`, height: `${hud.aim.height}%`,
    }}><i /><i /><i /><i /></div>}
    {hud.scouting && <Approach hud={hud} />}
    <div className="corner wordmark"><Logo /></div>
    <div className="corner utility">
      <Slant label={hud.scouting ? 'Back from scout' : 'Scout'} className={`scout ${hud.scouting ? 'selected' : ''}`}
        aria-pressed={hud.scouting} onClick={actions.scout}>{hud.scouting ? <ArrowLeft /> : <Binoculars />}<b>{hud.scouting ? 'Back' : 'Scout'}</b>
        {!hud.scouting && hud.offset > 0 && <span className="scout-offset digits">+{hud.offset.toFixed(2)}s</span>}</Slant>
      <Slant label="How to play" className="icon" onClick={actions.help}><CircleHelp /></Slant>
      <SoundButton sound={sound} mute={actions.mute} />
      <Slant label="Settings" className="icon" onClick={actions.settings}><Settings /></Slant>
    </div>
    {hud.scouting && <div className="forecast" aria-label="Traffic forecast">
      <div className="forecast-target">
        {bands.length > 1 && <Slant label="Previous target" className="icon" onClick={() => actions.zone(-1)}><ChevronLeft /></Slant>}
        <div><span className="eyebrow"><Crosshair /> Forecast · {hud.zone + 1}/{bands.length}</span>
          <strong>{bands[hud.zone].name}</strong><span className="forecast-time digits">{hud.arrival.toFixed(1)}s at cruise</span></div>
        {bands.length > 1 && <Slant label="Next target" className="icon" onClick={() => actions.zone(1)}><ChevronRight /></Slant>}
      </div>
      <div className="prize-guide" aria-label="Pickup guide"><span className="prize-cash">◆ $25k</span><span className="prize-nitro"><Zap /> Nitro</span>
        <span className="prize-blast"><Bomb /> Blast+</span><span className="prize-double">×2 Damage</span></div>
    </div>}
    <div className={`console${hud.scouting ? ' forecast-console' : ''}`}>
      <div className={`picker junction${hud.scouting ? ' tactic' : ''}`}>
        <div className="eyebrow"><MapPin /> {event.city} · {event.country} <Index item={hud.junction} count={junctions.length} /></div>
        {hud.scouting ? <p className="route-tip">{event.tip}</p> : <>
        <div className="picker-title"><strong>{event.name}</strong><PickerArrows name="junction" change={step => actions.pick(step, 0)} /></div>
        <div className="bestline"><Trophy /><span>Best <b>{cash(best)}</b></span><i /><span>Gold <b className="gold">{cash(event.targets[2])}</b></span></div>
        </>}
      </div>
      <div className="launch">
        <Action label="Launch" onClick={actions.launch}><Key>Space</Key><b>Launch</b><Chevrons /></Action>
        {hud.scouting ? <><div className="hints"><span><Key>V</Key> Back to garage</span></div><div className="touch-hint">Tap Back to leave scout</div></>
          : <><div className="hints"><span><Key>A</Key><Key>D</Key> Steer</span><span><Key>S</Key> Brake</span><span><Key>Shift</Key> Boost</span></div>
            <div className="touch-hint"><span>Hold to steer, brake or boost</span><span className="touch-short">Steer · Brake · Boost</span></div></>}
      </div>
      {hud.scouting ? <div className="picker vehicle offset">
        <div className="eyebrow"><Timer /> Traffic offset</div>
        <div className="offset-row">
          <Slant label="Earlier traffic" title="Earlier traffic (Q)" className="icon" disabled={hud.offset <= 0} onClick={() => actions.timing(-1)}><ChevronLeft /></Slant>
          <output className="digits">+{hud.offset.toFixed(2)}s</output>
          <Slant label="Later traffic" title="Later traffic (E)" className="icon" disabled={hud.offset >= 8} onClick={() => actions.timing(1)}><ChevronRight /></Slant>
        </div>
        <div className="offset-copy"><span className="offset-keys"><Key>Q</Key><Key>E</Key></span> Shift traffic in 0.25s steps before launch.</div>
      </div> : <div className="picker vehicle">
        <div className="eyebrow"><CarFront /> Vehicle <Index item={hud.car} count={cars} /></div>
        <div className="picker-title"><PickerArrows name="vehicle" change={step => actions.pick(0, step)} /><strong>{car.name}</strong></div>
        <div className="ratings">
          <span aria-label={`Speed ${car.speed} of 5`}>Speed <Blocks count={5} filled={car.speed} /></span>
          <span aria-label={`Mass ${car.mass} of 5`}>Mass <Blocks count={5} filled={car.mass} /></span>
        </div>
      </div>}
    </div>
  </section>
}

function holdEvents(control: Control, hold: HudActions['hold']): ButtonHTMLAttributes<HTMLButtonElement> {
  return {
    onPointerDown(event) {
      if (event.button !== 0) return
      event.preventDefault()
      event.currentTarget.setPointerCapture(event.pointerId)
      hold(control, `pointer:${event.pointerId}`, true)
    },
    onPointerUp(event) { hold(control, `pointer:${event.pointerId}`, false) },
    onPointerCancel(event) { hold(control, `pointer:${event.pointerId}`, false) },
    onLostPointerCapture(event) { hold(control, `pointer:${event.pointerId}`, false) },
    onKeyDown(event) {
      if (event.key === 'Enter') {
        event.preventDefault()
        hold(control, `enter:${control}`, true)
      }
    },
    onKeyUp(event) { if (event.key === 'Enter') hold(control, `enter:${control}`, false) },
    onBlur() { hold(control, `enter:${control}`, false) },
  }
}

export function PlayHud({ hud, sound, shake, actions }: { hud: Hud; sound: boolean; shake: boolean; actions: HudActions }) {
  const targets = junctions[hud.junction].targets
  const next = targets.findIndex(target => hud.score < target)
  const progress = Math.min(hud.score / targets[2], 1)
  const crash = hud.phase === 'crash'
  const blastReady = hud.bigBlast && !hud.blasted
  const charge = Math.min(100, Math.floor(hud.charge * 100))
  return <section className={`overlay playing${crash ? ' crashing' : ' approaching'}`} aria-label={hud.replay ? 'Replay HUD' : 'Driving HUD'}>
    {shake && hud.flash > .005 && <div className="flash" style={{ opacity: .23 * hud.flash }} />}
    <div className="damage corner">
      <div className="eyebrow"><Trophy /> Damage</div>
      <div className="score digits">{cash(hud.score)}</div>
      <div className="goal-line" role="progressbar" aria-label="Medal progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
        <div className="goal-fill" style={{ width: `${progress * 100}%` }} />
        {targets.map((value, i) => <i key={value} className={`${medalClass[i]} ${hud.score >= value ? 'hit' : ''}`}
          style={{ left: `${value / targets[2] * 100}%` }} />)}
      </div>
      <div className="next-goal">{next < 0 ? <b className="gold">Gold target cleared</b> : <>{medals[next]} <b>{cash(targets[next])}</b></>}</div>
      {(blastReady || hud.doubleActive) && <div className="perk-tags">
        {blastReady && <b className="prize-blast"><Bomb /> Blast+</b>}{hud.doubleActive && <b className="prize-double">×2 Damage</b>}
      </div>}
    </div>
    <div className="play-status" aria-live="off">
      {hud.replay ? <div className="badge replay-badge">Replay</div> : hud.chain > 1 && <div className="badge combo">
        <b className="digits">{hud.chain}</b> vehicle chain <strong className="digits">×{hud.multiplier.toFixed(1)}</strong>
      </div>}
      {hud.message && <div className="play-message" key={hud.message}>{hud.message}</div>}
    </div>
    <div className="play-tools corner">
      {crash && <div className="badge timer"><Timer /><b className="digits">{hud.left.toFixed(1)}<small>s</small></b></div>}
      <SoundButton sound={sound} mute={actions.mute} />
      {!crash && !hud.replay && <Slant label="Retry" className="icon retry-top" onClick={actions.launch}><RotateCcw /></Slant>}
      <Slant label="Pause" className="icon" onClick={actions.pause}><Pause /></Slant>
    </div>
    {!crash && <Radar hud={hud} />}
    {hud.player && !hud.replay && <div className="player-marker" aria-hidden="true" style={{
      left: `${hud.player.x}%`, top: `${hud.player.y}%`,
    }}><span>You</span><svg viewBox="0 0 20 13"><path d="M2 2h16l-8 9z" fill="var(--gold)" stroke="var(--ink)" strokeWidth="2.25" strokeLinejoin="round" /></svg></div>}
    {hud.popups.map(popup => <div key={popup.id} aria-hidden="true" className="award digits" style={{
      left: `${popup.x}%`, top: `${popup.y}%`, opacity: Math.min(1, popup.life * 2.25),
    }}>{popup.text}</div>)}
    <div className="play-bottom">
      <div className="play-left">
        {crash ? <div className="crash-stats"><span><CarFront /> <b className="digits">{hud.vehicles}</b> {plural(hud.vehicles, 'car')}</span>
          <span><Bomb /> <b className="digits">{hud.explosions}</b> {plural(hud.explosions, 'blast')}</span></div>
          : <div className="speed"><b className="digits">{hud.speed}</b><small>km/h</small></div>}
        {!hud.replay && <div className="touch-steer">
          <Slant label="Steer left" {...holdEvents(Control.Left, actions.hold)}><ChevronLeft /></Slant>
          <Slant label="Steer right" {...holdEvents(Control.Right, actions.hold)}><ChevronRight /></Slant>
        </div>}
      </div>
      {hud.replay ? <Action label="Skip replay" className="compact play-center" onClick={actions.skip}>Skip replay <Chevrons /></Action>
        : crash && !hud.blasted && <Action label="Detonate" disabled={charge < 100} className="compact play-center detonate" onClick={actions.detonate}>
          {charge < 100 ? <><Bomb /><span>Blast charging</span><b className="digits">{charge}%</b><i className="charging" style={{ width: `${charge}%` }} /></>
            : <><Key>Space</Key><Bomb /><b>Detonate</b></>}
        </Action>}
      {!hud.replay && <div className="play-right">
        {!crash && <Slant label="Boost" className={`boost${hud.boosting ? ' engaged' : ''}`} disabled={hud.boost <= 0}
          aria-valuetext={`${Math.round(hud.boost * 100)}% boost remaining`} {...holdEvents(Control.Boost, actions.hold)}>
          <Zap /><span>Boost <Blocks filled={hud.boost * 8} count={8} /></span><Key>Shift</Key>
        </Slant>}
        {!crash && <Slant label="Brake" className={`brake${hud.braking ? ' engaged' : ''}`} {...holdEvents(Control.Brake, actions.hold)}>
          <CircleStop /><span>Brake</span><Key>S</Key>
        </Slant>}
        {crash && hud.blasted && hud.left <= 6 && <Action label="Finish" className="compact finish" onClick={actions.finish}><Flag /><b>Finish</b></Action>}
        <Slant label="Retry" className="retry" onClick={actions.launch}><RotateCcw /><span>Retry</span><Key>R</Key></Slant>
      </div>}
    </div>
  </section>
}
