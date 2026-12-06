import { useEffect, useState } from 'react'
import { contact, event, registration, ticker } from '../../data/hackathonData'
import { Button } from '../ui/Button'
import { Countdown } from '../ui/Countdown'
import { Container } from '../ui/Container'
import { RevealLines } from '../ui/RevealLines'
import { Ticker } from '../ui/Ticker'

function useLocalClock(timeZone: string) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(id)
  }, [])
  return new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(now)
}

function Corner({ className }: { className: string }) {
  return <span aria-hidden className={`absolute h-4 w-4 border-sand/40 ${className}`} />
}

interface HeroProps {
  /** False while the preloader is up — entrance animations wait for it. */
  ready: boolean
}

export function Hero({ ready }: HeroProps) {
  const clock = useLocalClock(event.timeZone)
  const [first, ...rest] = event.shortName.split(' ')
  const meta = [
    { k: 'Dates', v: event.dates },
    { k: 'Duration', v: event.duration },
    { k: 'Venue', v: event.venue },
  ]
  /** Fade-up entrance, held until the preloader has gone. */
  const enter = (delay: number, extra: string) => ({
    className: `transition-[opacity,translate] duration-1000 ease-out-expo ${ready ? 'translate-y-0 opacity-100' : 'translate-y-6 opacity-0'} ${extra}`,
    style: { transitionDelay: `${delay}ms` },
  })

  return (
    <section id="top" className="relative flex min-h-[100svh] flex-col justify-end overflow-hidden">
      {/* Foreground shade: the title sits on darkened dunes, the sky stays clean. */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-[72%] bg-gradient-to-t from-obsidian via-obsidian/70 to-transparent" />
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-obsidian/60 to-transparent" />

      {/* HUD frame */}
      <div aria-hidden className={`pointer-events-none absolute inset-4 transition-opacity duration-1000 md:inset-6 ${ready ? 'opacity-100' : 'opacity-0'}`}>
        <Corner className="left-0 top-0 border-l border-t" />
        <Corner className="right-0 top-0 border-r border-t" />
        <Corner className="bottom-0 left-0 border-b border-l" />
        <Corner className="bottom-0 right-0 border-b border-r" />
      </div>
      <div
        className={`pointer-events-none absolute inset-x-0 top-24 hidden font-mono text-[10px] uppercase tracking-[0.28em] text-sand/60 transition-opacity delay-500 duration-1000 md:block ${ready ? 'opacity-100' : 'opacity-0'}`}
      >
        <Container className="flex justify-between">
          <span className="flex items-center gap-2">
            <span className="h-1.5 w-1.5 animate-pulse-dot bg-spice" />
            {event.coordinates}
          </span>
          <span className="tabular-nums">
            Local {clock} {event.timeZoneLabel}
          </span>
        </Container>
      </div>

      <Container className="relative pb-6 pt-24 md:pb-14 md:pt-32">
        <div className="mb-5 flex flex-col-reverse gap-4 md:mb-8 md:flex-row md:items-end md:justify-between md:gap-6">
          <p {...enter(150, 'font-mono text-[11px] uppercase tracking-[0.3em] text-sand/70')}>
            {contact.organizer} presents <span className="text-spice">—</span> {event.edition}
          </p>
          <div {...enter(500, 'self-start md:self-auto')}>
            <Countdown target={registration.ignitionISO} />
          </div>
        </div>

        <div className="grid items-end gap-6 md:gap-10">
          <RevealLines
            as="h1"
            play={ready}
            delay={200}
            stagger={120}
            className="font-display text-[clamp(3.2rem,11.6vw,12.5rem)] font-bold uppercase leading-[0.8] tracking-[0.06em] text-sand"
            lines={[
              first,
              <>
                {rest.join(' ')}
                <span className="ml-[0.12em] align-top font-mono text-[0.16em] font-medium tracking-[0.12em] text-spice">
                  //{event.year}
                </span>
              </>,
            ]}
          />

          <div className="grid gap-5 border-t border-sand/15 pt-5 md:gap-8 md:pt-8 lg:grid-cols-12 lg:items-end">
            <p {...enter(700, 'max-w-sm text-base font-light leading-snug text-sand/85 sm:text-lg md:text-xl lg:col-span-4')}>
              {event.subTagline}
              <span aria-hidden className="ml-1 inline-block h-4 w-[7px] translate-y-0.5 animate-blink bg-spice" />
            </p>
            <dl {...enter(820, 'border-t border-sand/15 lg:col-span-4 lg:border-t-0')}>
              {meta.map((m) => (
                <div key={m.k} className="flex items-baseline justify-between gap-6 border-b border-sand/15 py-2 md:py-2.5 last:border-b-0 lg:last:border-b-0">
                  <dt className="font-mono text-[10px] uppercase tracking-[0.28em] text-sand/45">{m.k}</dt>
                  <dd className="text-right text-sm text-sand">{m.v}</dd>
                </div>
              ))}
            </dl>
            {/* Phones: the two CTAs share one row; from sm they size to their labels. */}
            <div {...enter(940, 'grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 sm:flex sm:flex-wrap lg:col-span-4 lg:justify-end')}>
              <Button cta={registration.primaryCta} fluid />
              <Button cta={registration.tertiaryCta} variant="ghost" fluid />
            </div>
          </div>
        </div>
      </Container>

      {/* Fact crawl along the foot of the hero (z-10: stays above About's fade-in). */}
      <div className={`relative z-10 transition-opacity delay-1000 duration-1000 ${ready ? 'opacity-100' : 'opacity-0'}`}>
        <Ticker items={ticker} />
      </div>

      {/* Scroll cue */}
      <div aria-hidden className="pointer-events-none absolute bottom-24 right-8 hidden flex-col items-center gap-3 md:flex">
        <span className="font-mono text-[9px] uppercase tracking-[0.3em] text-sand/50 [writing-mode:vertical-rl]">Scroll</span>
        <span className="relative h-14 w-px overflow-hidden bg-sand/15">
          <span className="absolute inset-0 animate-scroll-line bg-sand" />
        </span>
      </div>
    </section>
  )
}
