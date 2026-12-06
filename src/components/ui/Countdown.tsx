import { useEffect, useState } from 'react'

interface CountdownProps {
  /** ISO timestamp to count down to. */
  target: string
  className?: string
}

const pad = (n: number, w = 2) => String(n).padStart(w, '0')

/**
 * "COUNTDOWN TO IGNITION" HUD readout. After the target passes it flips to a
 * mission-elapsed T+ counter rather than freezing at zero.
 */
export function Countdown({ target, className = '' }: CountdownProps) {
  const targetMs = new Date(target).getTime()
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [])

  const diff = targetMs - now
  const elapsed = diff <= 0
  const total = Math.floor(Math.abs(diff) / 1000)
  const units = [
    { k: 'Days', v: pad(Math.floor(total / 86400), 3) },
    { k: 'Hrs', v: pad(Math.floor((total % 86400) / 3600)) },
    { k: 'Min', v: pad(Math.floor((total % 3600) / 60)) },
    { k: 'Sec', v: pad(total % 60) },
  ]

  return (
    <div className={`hud-glass relative border border-amber-500/20 bg-black/60 px-5 py-4 backdrop-blur-md ${className}`} role="timer" aria-live="off">
      <span aria-hidden className="absolute -left-px -top-px h-2.5 w-2.5 border-l border-t border-spice" />
      <span aria-hidden className="absolute -right-px -top-px h-2.5 w-2.5 border-r border-t border-spice" />
      <span aria-hidden className="absolute -bottom-px -left-px h-2.5 w-2.5 border-b border-l border-spice" />
      <span aria-hidden className="absolute -bottom-px -right-px h-2.5 w-2.5 border-b border-r border-spice" />
      <div className="flex items-center justify-between gap-6 font-mono text-[10px] uppercase tracking-[0.3em]">
        <span className="flex items-center gap-2 text-sand/70">
          <span className="h-1.5 w-1.5 animate-pulse-dot bg-spice" />
          {elapsed ? 'Ignition confirmed' : 'Countdown to ignition'}
        </span>
        <span className="text-spice">{elapsed ? 'T+' : 'T−'}</span>
      </div>
      <div className="mt-3 flex items-end gap-2 font-mono tabular-nums text-sand">
        {units.map((u, i) => (
          <div key={u.k} className="flex items-end gap-2">
            {i > 0 && <span className="pb-4 text-xl text-amber-500/40 md:text-2xl">:</span>}
            <div className="text-center">
              <div className={`text-3xl font-medium leading-none md:text-[2.6rem] ${i === 3 ? 'text-spice' : ''}`}>{u.v}</div>
              <div className="mt-2 text-[9px] uppercase tracking-[0.3em] text-sand/40">{u.k}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
