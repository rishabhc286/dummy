import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useEffect, useRef, useState } from 'react'
import { phases } from '../../data/hackathonData'
import { showcase } from '../../lib/showcase'
import { Container } from '../ui/Container'

gsap.registerPlugin(ScrollTrigger)

/** Phase panels sit opposite the ornithopter: right, left, right (desktop). */
const TEXT_SIDE = ['lg:col-start-8', 'lg:col-start-1', 'lg:col-start-8']

/**
 * Pinned "how it works" chapter. The section is one screen tall per phase; its inner
 * frame sticks while the ornithopter (3D scene, behind) flies in close and turns with
 * the scroll. Scroll positions are published to `showcase` for the 3D side.
 */
export function Mission() {
  const root = useRef<HTMLElement>(null)
  const bars = useRef<(HTMLSpanElement | null)[]>([])
  const [active, setActive] = useState(0)

  useEffect(() => {
    const el = root.current
    if (!el) return
    const n = phases.length
    const triggers = [
      ScrollTrigger.create({
        trigger: el,
        start: 'top bottom',
        end: 'top top',
        onUpdate: (s) => (showcase.enter = s.progress),
        onLeaveBack: () => (showcase.enter = 0),
        onLeave: () => (showcase.enter = 1),
      }),
      ScrollTrigger.create({
        trigger: el,
        start: 'top top',
        end: 'bottom bottom',
        onUpdate: (s) => {
          showcase.progress = s.progress
          setActive(Math.min(n - 1, Math.floor(s.progress * n)))
          bars.current.forEach((b, i) => {
            if (b) b.style.transform = `scaleX(${Math.min(1, Math.max(0, s.progress * n - i))})`
          })
        },
      }),
      ScrollTrigger.create({
        trigger: el,
        start: 'bottom bottom',
        end: 'bottom top',
        onUpdate: (s) => (showcase.exit = s.progress),
        onLeaveBack: () => (showcase.exit = 0),
        onLeave: () => (showcase.exit = 1),
      }),
    ]
    return () => {
      triggers.forEach((t) => t.kill())
      showcase.enter = showcase.progress = showcase.exit = 0
    }
  }, [])

  return (
    <section ref={root} id="mission" aria-label="How it works" style={{ height: `${phases.length * 100 + 40}svh` }} className="relative">
      <div className="sticky top-0 flex h-[100svh] flex-col overflow-hidden">
        {/* Shade on the text side keeps copy legible over the bright sky. */}
        <div
          aria-hidden
          className={`pointer-events-none absolute inset-0 transition-opacity duration-1000 ${active === 1 ? 'opacity-0' : 'opacity-100'} bg-[linear-gradient(270deg,color-mix(in_srgb,var(--color-obsidian)_88%,transparent)_0%,color-mix(in_srgb,var(--color-obsidian)_55%,transparent)_38%,transparent_62%)]`}
        />
        <div
          aria-hidden
          className={`pointer-events-none absolute inset-0 transition-opacity duration-1000 ${active === 1 ? 'opacity-100' : 'opacity-0'} bg-[linear-gradient(90deg,color-mix(in_srgb,var(--color-obsidian)_88%,transparent)_0%,color-mix(in_srgb,var(--color-obsidian)_55%,transparent)_38%,transparent_62%)]`}
        />
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-obsidian to-transparent" />
        <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-obsidian via-obsidian/60 to-transparent lg:h-40 lg:via-transparent" />

        <Container className="relative flex flex-1 flex-col pb-8 pt-24 md:pt-28">
          {/* Step rail */}
          <div className="flex items-center justify-between gap-6 font-mono text-[10px] uppercase tracking-[0.28em] text-sand/50">
            <span>
              <span className="text-spice">(02)</span> — Mission
            </span>
            <ol className="flex flex-1 items-center gap-3 md:max-w-xl">
              {phases.map((p, i) => (
                <li key={p.number} className="flex flex-1 flex-col gap-2">
                  <span className={`transition-colors duration-500 ${i === active ? 'text-sand' : 'text-sand/35'}`}>
                    {p.number} <span className="hidden sm:inline">{p.step}</span>
                  </span>
                  <span className="block h-px bg-sand/15">
                    <span ref={(b) => void (bars.current[i] = b)} className="block h-px origin-left bg-spice" style={{ transform: 'scaleX(0)' }} />
                  </span>
                </li>
              ))}
            </ol>
          </div>

          {/* Phase panels — stacked in one grid cell, crossfading */}
          <div className="grid flex-1 items-end lg:items-center">
            {phases.map((p, i) => {
              const state = i === active ? 'on' : i < active ? 'past' : 'next'
              return (
                <article
                  key={p.number}
                  aria-hidden={state !== 'on'}
                  className={`col-start-1 row-start-1 grid lg:grid-cols-12 ${state === 'on' ? '' : 'pointer-events-none'}`}
                >
                  <div className={`lg:col-span-5 ${TEXT_SIDE[i]}`}>
                    <div className="overflow-hidden">
                      <div
                        className={`font-display text-[clamp(5.5rem,16vw,15rem)] font-bold leading-[0.98] tracking-[0.06em] text-transparent [-webkit-text-stroke:1px_color-mix(in_srgb,var(--color-sand)_35%,transparent)] transition-transform duration-[900ms] ease-out-expo ${
                          state === 'on' ? 'translate-y-0' : state === 'past' ? '-translate-y-full' : 'translate-y-full'
                        }`}
                      >
                        {p.number}
                      </div>
                    </div>
                    <div className="mt-4 overflow-hidden">
                      <h3
                        className={`font-display text-[clamp(2.6rem,5.3vw,5.6rem)] font-bold uppercase leading-[0.98] tracking-[0.06em] text-sand transition-transform delay-75 duration-[900ms] ease-out-expo ${
                          state === 'on' ? 'translate-y-0' : state === 'past' ? '-translate-y-full' : 'translate-y-full'
                        }`}
                      >
                        {p.step}
                      </h3>
                    </div>
                    <div
                      className={`transition-[opacity,translate] duration-700 ease-out-expo ${
                        state === 'on' ? 'translate-y-0 opacity-100 delay-200' : 'translate-y-4 opacity-0'
                      }`}
                    >
                      <p className="mt-5 font-mono text-[11px] uppercase tracking-[0.3em] text-spice">// {p.title}</p>
                      <p className="mt-4 max-w-md text-base leading-relaxed text-sand/75 md:text-lg">{p.body}</p>
                      <ul className="mt-6 flex flex-wrap gap-2">
                        {p.facts.map((f) => (
                          <li key={f} className="border border-sand/20 bg-obsidian/40 px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-sand/80 backdrop-blur-sm">
                            {f}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        </Container>
      </div>
    </section>
  )
}
