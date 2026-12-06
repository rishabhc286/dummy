import { useEffect, useState } from 'react'
import { event } from '../data/hackathonData'

interface PreloaderProps {
  onDone: () => void
}

const MIN_MS = 1700
const MAX_MS = 6000

/**
 * Brief cinematic intro. Holds until fonts are ready (minimum MIN_MS) and never longer
 * than MAX_MS, so a slow 3D download never blocks the page.
 */
export function Preloader({ onDone }: PreloaderProps) {
  const [pct, setPct] = useState(0)
  const [leaving, setLeaving] = useState(false)

  useEffect(() => {
    const start = performance.now()
    let fontsReady = false
    document.fonts?.ready.then(() => (fontsReady = true))
    let raf = 0
    let finished = false
    const tick = (now: number) => {
      const t = now - start
      const goal = fontsReady && t > MIN_MS ? 100 : Math.min(92, (t / MIN_MS) * 92)
      setPct((p) => Math.min(100, p + (goal - p) * 0.08 + (goal === 100 ? 0.6 : 0)))
      if ((fontsReady && t > MIN_MS + 350) || t > MAX_MS) {
        if (!finished) {
          finished = true
          setPct(100)
          setLeaving(true)
          window.setTimeout(onDone, 250)
        }
        return
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [onDone])

  return (
    <div
      aria-hidden
      className={`fixed inset-0 z-[70] flex flex-col justify-between bg-obsidian p-6 transition-[clip-path] duration-[1100ms] ease-out-expo md:p-10 ${
        leaving ? '[clip-path:inset(0_0_100%_0)]' : '[clip-path:inset(0_0_0%_0)]'
      }`}
    >
      <div className="flex justify-between font-mono text-[10px] uppercase tracking-[0.3em] text-sand/50">
        <span>{event.name}</span>
        <span>{event.coordinates}</span>
      </div>
      <div className="font-display text-[clamp(5rem,22vw,22rem)] font-bold leading-[0.8] tracking-[0.06em] text-sand tabular-nums">
        {String(Math.floor(pct)).padStart(3, '0')}
      </div>
      <div>
        <div className="mb-3 flex justify-between font-mono text-[10px] uppercase tracking-[0.3em] text-sand/50">
          <span>Approaching Arrakis</span>
          <span className="text-spice">{event.dates}</span>
        </div>
        <div className="h-px bg-sand/15">
          <div className="h-px origin-left bg-spice" style={{ transform: `scaleX(${pct / 100})` }} />
        </div>
      </div>
    </div>
  )
}
