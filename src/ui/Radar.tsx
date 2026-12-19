import type { Hud } from '../game/controls'
import { courses, prizeColors } from '../game/courses'

function Road({ hud, overview = false }: { hud: Hud; overview?: boolean }) {
  const course = courses[hud.junction], paris = hud.junction === 4
  const token = overview ? 1.8 : 1.02
  const marker = overview ? 1.35 : 1
  return <g>
    <rect x={-course.half} y="-113" width={course.half * 2} height={course.startZ + 142} fill="#323f4d" />
    <path d={`M0 -108V${course.startZ + 24}`} stroke="#60707d" strokeWidth=".38" strokeDasharray="2 2" />
    {paris ? <g fill="none" stroke="#424e59">
      <circle r="22.5" strokeWidth="7" /><circle r="17.5" strokeWidth="5.1" /><circle r="12.4" strokeWidth="5.1" />
      <circle r="9.4" fill="#30493d" stroke="#708354" strokeWidth=".8" />
      <rect x="-1.3" y="74" width="2.6" height="69" fill="#63805a" stroke="none" />
    </g> : course.bands.map(b => <rect key={b.name} x={b.side === 'right' ? -course.half : -32} y={b.z - b.half}
      width={b.side === 'both' ? 64 : 32 + course.half} height={b.half * 2} fill={b.deck ? '#395d73' : '#414e5d'}
      stroke={b.deck ? '#64c8d1' : '#4f5b61'} strokeWidth=".51" />)}
    {hud.junction === 1 && <rect x="-2.6" y="27" width="5.2" height="66" fill="#ab5b47" />}
    {hud.junction === 3 && <g fill="#7d6352"><rect x="-8.5" y="108.5" width="6" height="11" /><rect x="2.5" y="72.5" width="6" height="11" /></g>}
    {course.ramps.map(r => <g key={r.near} stroke="#ffdb53" fill="none" strokeWidth={overview ? 1.05 : .64}>
      <rect x={r.x - r.width / 2} y={r.far} height={r.near - r.far} width={r.width} fill="#776746" stroke="none" />
      <path d={`M${r.x - 1.6} ${r.far + 3}l1.6 -1.4 1.6 1.4m-3.2 2.7l1.6 -1.4 1.6 1.4`} />
    </g>)}
    {course.pickups.map((p, i) => hud.collected.includes(i) ? null :
      <rect key={i} x={p.x - token} y={p.z - token} width={token * 2} height={token * 2}
        transform={`rotate(45 ${p.x} ${p.z})`} fill={`#${prizeColors[p.kind].toString(16)}`} stroke="#101725" strokeWidth=".31" />)}
    {!overview && hud.radar.map(({ x, z, length, width, angle, heavy, elevated }, i) =>
      <rect key={i} x={x - width / 2} y={z - length / 2} width={width} height={length} rx=".36"
        transform={`rotate(${-angle * 180 / Math.PI} ${x} ${z})`} fill={heavy ? '#f9a45b' : '#e5f3f8'}
        stroke={elevated ? '#42ddec' : '#17222d'} strokeWidth={elevated ? '.53' : '.29'} />)}
    <path transform={`translate(${hud.heroX} ${hud.heroZ}) scale(${marker})`}
      d="M0 -3.5l2.45 5.55-2.45-.65-2.45.65z" fill="#ffd122" stroke="#131822" strokeWidth=".68" />
  </g>
}

export function Radar({ hud }: { hud: Hud }) {
  const band = courses[hud.junction].bands[hud.zone]
  return <aside className="radar corner" aria-label={`Live traffic: ${band.name}, ${hud.meters} meters`}>
    <div className="radar-title"><span>{band.name}</span><b className="digits">{hud.meters} m</b></div>
    <svg viewBox="-32 -61 64 68" aria-hidden="true">
      <g transform={`translate(0 ${-hud.heroZ})`}><Road hud={hud} /></g>
    </svg>
  </aside>
}

export function Approach({ hud }: { hud: Hud }) {
  const course = courses[hud.junction], end = course.bands[0].z + course.bands[0].half
  return <aside className="approach-map" aria-label="Run-up map">
    <div className="eyebrow">Run-up</div><b className="digits">{Math.round(course.startZ - end)} m</b>
    <svg viewBox={`-18 ${end - 5} 36 ${course.startZ - end + 11}`} aria-hidden="true"><Road hud={hud} overview /></svg>
  </aside>
}
