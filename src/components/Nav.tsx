import { Sun, Waves } from 'lucide-react'
import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { usePlanetTheme } from '../context/planetTheme'
import { event, navLinks, planets, registration } from '../data/hackathonData'

export function LogoMark({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <rect x="0.5" y="0.5" width="31" height="31" fill="none" stroke="currentColor" strokeOpacity="0.35" />
      <circle cx="21" cy="11" r="3.2" className="fill-spice" />
      <path d="M3 24 Q10 15 17 21 T29 18" fill="none" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  )
}

/**
 * Tactical planet switch: ARRAKIS // DAY ⇄ CALADAN // NIGHT. The ink bleeds out from
 * the exact click point (or the button's center for keyboard activation).
 */
function PlanetToggle({ className = '' }: { className?: string }) {
  const { planet, switchPlanet } = usePlanetTheme()
  const caladan = planet === 'caladan'
  const next = planets[caladan ? 'arrakis' : 'caladan']
  const Icon = caladan ? Waves : Sun

  const onClick = (e: MouseEvent<HTMLButtonElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const keyboard = e.detail === 0
    switchPlanet({ x: keyboard ? r.left + r.width / 2 : e.clientX, y: keyboard ? r.top + r.height / 2 : e.clientY })
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Switch to ${next.label}`}
      title={`Switch to ${next.label}`}
      className={`group/planet relative inline-flex h-10 items-center gap-2.5 border border-amber-500/25 bg-obsidian/40 px-3 font-mono text-[10px] font-medium uppercase tracking-[0.2em] text-sand/80 transition-[border-color,color,box-shadow] duration-300 hover:border-spice/70 hover:text-sand hover:shadow-[0_0_22px_-6px_var(--color-spice)] active:translate-y-px md:px-4 ${className}`}
    >
      <span aria-hidden className="absolute -left-px -top-px h-1.5 w-1.5 border-l border-t border-spice" />
      <span aria-hidden className="absolute -bottom-px -right-px h-1.5 w-1.5 border-b border-r border-spice" />
      <Icon size={15} strokeWidth={1.75} className="text-spice transition-transform duration-500 ease-out-expo group-hover/planet:rotate-[20deg]" />
      <span className="hidden xl:inline">{planets[planet].label}</span>
      {/* Two-planet indicator: lit dot = current world. */}
      <span aria-hidden className="flex gap-1">
        <span className={`h-1 w-1 ${caladan ? 'bg-sand/25' : 'bg-spice'}`} />
        <span className={`h-1 w-1 ${caladan ? 'bg-spice' : 'bg-sand/25'}`} />
      </span>
    </button>
  )
}

export function Nav() {
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const [active, setActive] = useState<string | null>(null)
  const bar = useRef<HTMLDivElement>(null)

  // Highlight the section currently under the middle of the screen.
  useEffect(() => {
    const els = navLinks.map((l) => document.getElementById(l.id)).filter((e): e is HTMLElement => !!e)
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(e.target.id)
      },
      { rootMargin: '-45% 0px -54% 0px' },
    )
    els.forEach((e) => io.observe(e))
    return () => io.disconnect()
  }, [])

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 60)
      const max = document.documentElement.scrollHeight - window.innerHeight
      if (bar.current) bar.current.style.transform = `scaleX(${max > 0 ? window.scrollY / max : 0})`
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    document.documentElement.style.overflow = open ? 'hidden' : ''
  }, [open])

  return (
    <>
      <nav
        className={`fixed inset-x-0 top-0 z-50 border-b backdrop-blur-xl transition-[background-color,border-color] duration-500 ${
          open ? 'border-transparent bg-transparent' : scrolled ? 'border-amber-500/20 bg-obsidian/80' : 'border-amber-500/10 bg-obsidian/35'
        }`}
      >
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between px-4 min-[360px]:px-6 md:h-20 md:px-10">
          <a href="#top" onClick={() => setOpen(false)} className="flex items-center gap-2.5 text-sand min-[360px]:gap-3">
            <LogoMark className="h-8 w-8" />
            <span className="whitespace-nowrap font-display text-[12px] font-bold tracking-[0.1em] min-[360px]:text-[13px] min-[360px]:tracking-[0.12em]">
              {event.shortName}
              <span className="ml-1.5 hidden font-mono text-[10px] font-medium tracking-[0.2em] text-spice min-[360px]:inline">//{event.year}</span>
            </span>
          </a>

          <ul className="hidden items-center gap-9 lg:flex">
            {navLinks.map((l) => (
              <li key={l.id}>
                <a
                  href={`#${l.id}`}
                  aria-current={active === l.id ? 'true' : undefined}
                  className={`group relative flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.22em] transition-colors hover:text-sand ${
                    active === l.id ? 'text-sand' : 'text-sand/60'
                  }`}
                >
                  <span
                    aria-hidden
                    className={`h-1 w-1 bg-spice transition-opacity duration-300 ${active === l.id ? 'opacity-100' : 'opacity-0 group-hover:opacity-60'}`}
                  />
                  {l.label}
                  <span
                    className={`absolute -bottom-1.5 left-3 h-px w-[calc(100%-0.75rem)] origin-left bg-spice transition-transform duration-500 ease-out-expo ${
                      active === l.id ? 'scale-x-100' : 'scale-x-0 group-hover:scale-x-100'
                    }`}
                  />
                </a>
              </li>
            ))}
          </ul>

          <div className="flex items-center gap-2 min-[360px]:gap-3">
            <PlanetToggle />
            <a
              href={registration.navCta.href}
              target="_blank"
              rel="noreferrer"
              className="scanlines hidden h-10 items-center gap-2.5 border border-spice bg-spice px-5 font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-obsidian shadow-[0_0_0_transparent] transition-[box-shadow,transform] duration-300 hover:shadow-[0_0_28px_-4px_color-mix(in_srgb,var(--color-spice)_65%,transparent)] active:translate-y-px sm:inline-flex"
            >
              <span aria-hidden className="h-1.5 w-1.5 animate-blink bg-obsidian" />
              {registration.navCta.label}
            </a>
            <button
              type="button"
              aria-label={open ? 'Close menu' : 'Open menu'}
              aria-expanded={open}
              onClick={() => setOpen((o) => !o)}
              className="relative grid h-10 w-10 place-items-center lg:hidden"
            >
              <span className={`absolute h-px w-6 bg-sand transition-transform duration-500 ease-out-expo ${open ? 'rotate-45' : '-translate-y-1'}`} />
              <span className={`absolute h-px w-6 bg-sand transition-transform duration-500 ease-out-expo ${open ? '-rotate-45' : 'translate-y-1'}`} />
            </button>
          </div>
        </div>
        <div ref={bar} className="absolute inset-x-0 bottom-0 h-px origin-left bg-spice" style={{ transform: 'scaleX(0)' }} />
      </nav>

      {/* Mobile menu */}
      <div
        className={`fixed inset-0 z-40 flex flex-col justify-between bg-obsidian px-6 pb-10 pt-28 transition-[opacity,visibility] duration-500 lg:hidden ${
          open ? 'visible opacity-100' : 'invisible opacity-0'
        }`}
      >
        <ul>
          {navLinks.map((l, i) => (
            <li key={l.id} className="overflow-hidden border-b border-sand/10">
              <a
                href={`#${l.id}`}
                onClick={() => setOpen(false)}
                style={{ transitionDelay: open ? `${80 + i * 50}ms` : '0ms' }}
                className={`flex items-baseline gap-4 py-4 transition-transform duration-700 ease-out-expo ${open ? 'translate-y-0' : 'translate-y-full'}`}
              >
                <span className="font-mono text-[11px] text-spice">0{i + 1}</span>
                <span className="font-display text-3xl font-bold uppercase text-sand">{l.label}</span>
              </a>
            </li>
          ))}
        </ul>
        <a
          href={registration.navCta.href}
          target="_blank"
          rel="noreferrer"
          className="scanlines flex h-14 items-center justify-center bg-spice font-mono text-xs font-bold uppercase tracking-[0.25em] text-obsidian"
        >
          {registration.navCta.label}
        </a>
      </div>
    </>
  )
}
