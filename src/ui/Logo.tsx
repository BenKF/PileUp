const streaks = 'M-53 3H-6V19H-40Z M-44 30H-6V45H-31Z M-34 56H-6V71H-21Z'
const p = 'M0 0H45L56 11V42L45 53H22V78H0ZM22 17V36H32L35 33V20L32 17Z'
const ile = 'M60 0H82V78H60Z M86 0H108V59H134V78H86Z M138 0H190V18H160V30H185V47H160V60H190V78H138Z'
const u = 'M195 0H217V56L220 59H227L230 56V0H252V66L240 78H207L195 66Z'

function Mark() {
  return <>
    <path d={streaks} fill="var(--gold)" />
    <path d={p + ile} fill="#fffdf6" />
    <path d={u} fill="var(--gold)" />
    <path d={p} transform="translate(257 0)" fill="var(--gold)" />
  </>
}

export function Logo() {
  return <svg role="img" aria-label="Pileup" className="logo" viewBox="0 0 392 106">
    <g transform="translate(66 10) skewX(-13)" fillRule="evenodd">
      <g stroke="#080d14" strokeWidth={12} strokeLinejoin="round"><g transform="translate(0 7)"><Mark /></g><Mark /></g>
      <Mark />
    </g>
  </svg>
}
