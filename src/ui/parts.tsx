import { useEffect, useId, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { X } from 'lucide-react'

export const cash = (value: number) => `$${Math.round(value).toLocaleString('en-US')}`
export const plural = (value: number, unit: string) => `${unit}${value === 1 ? '' : 's'}`
export const medals = ['Bronze', 'Silver', 'Gold'] as const
export const medalClass = ['bronze', 'silver', 'gold'] as const
type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { label: string; children: ReactNode }

export function Slant({ label, children, className = '', ...props }: ButtonProps) {
  return <button type="button" aria-label={label} title={label} className={`slant ${className}`} {...props}>
    <span>{children}</span>
  </button>
}

export function Action({ label, children, className = '', ...props }: ButtonProps) {
  return <button type="button" aria-label={label} title={label} className={`action ${className}`} {...props}>
    <span>{children}</span>
  </button>
}

export function Chevrons() {
  return <svg className="chevrons" viewBox="0 0 63 28" aria-hidden="true">
    <path d="M0 0h10l12 14-12 14H0l12-14zM20 0h10l12 14-12 14H20l12-14zM40 0h10l12 14-12 14H40l12-14z" fill="currentColor" />
  </svg>
}

export function Key({ children }: { children: ReactNode }) {
  return <kbd>{children}</kbd>
}

export function Medals({ targets }: { targets: readonly number[] }) {
  return <div className="medals">{targets.map((score, i) => <span key={score} className={medalClass[i]}>
    <i aria-hidden="true" />{medals[i]} <strong>{cash(score)}</strong>
  </span>)}</div>
}

export function Modal({ title, label, onClose, children, className = '' }:
  { title: string; label?: string; onClose?: () => void; children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDialogElement>(null)
  const heading = useId()
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    dialog.querySelector<HTMLElement>('[data-initial-focus]')?.focus({ preventScroll: true })
    dialog.scrollTop = 0
    return () => { if (dialog.open) dialog.close() }
  }, [])
  return <dialog ref={ref} className={`modal ${className}`} aria-labelledby={heading} onCancel={event => {
    event.preventDefault()
    onClose?.()
  }}>
    <div className="modal-body">
      <header className="modal-heading">
        <div>{label && <p className="eyebrow">{label}</p>}<h1 id={heading}>{title}</h1></div>
        {onClose && <Slant label="Close" className="icon" onClick={onClose}><X /></Slant>}
      </header>
      {children}
    </div>
  </dialog>
}
