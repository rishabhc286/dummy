import { prizePool } from '../../data/hackathonData'
import { Container, Section } from '../ui/Container'
import { CountUp } from '../ui/CountUp'
import { HudCard } from '../ui/HudCard'
import { Label } from '../ui/Label'
import { Reveal } from '../ui/Reveal'

export function Prizes() {
  const podium = prizePool.prizes.slice(0, 3)
  const others = prizePool.prizes.slice(3)

  return (
    <Section id="prizes" tone="veil" className="overflow-hidden pb-28 md:pb-44">
      <Container>
        <Label index="05">Prize pool</Label>
        <Reveal>
          <div className="mt-6 font-display text-[clamp(3.6rem,13vw,13rem)] font-bold leading-[0.95] tracking-[0.04em] text-sand">
            <CountUp value={prizePool.totalLabel} duration={2200} />
          </div>
        </Reveal>
        <Reveal delay={100}>
          <p className="mt-4 font-mono text-[11px] uppercase tracking-[0.3em] text-sand/50">
            Total pool <span className="text-spice">·</span> {prizePool.prizes.length} prize categories
          </p>
        </Reveal>

        <div className="mt-16 grid gap-5 md:mt-24 md:grid-cols-3 md:gap-6">
          {podium.map((p, i) => (
            <Reveal key={p.place} delay={i * 110} className="h-full">
              <HudCard hot={i === 0} className="flex h-full flex-col p-7 md:p-9">
                {i === 0 && (
                  <span
                    aria-hidden
                    className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,color-mix(in_srgb,var(--color-spice)_16%,transparent),transparent_65%)]"
                  />
                )}
                <div className="relative flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.28em] text-sand/50">
                  <span>
                    <span className="text-spice">0{i + 1}</span> — {p.place}
                  </span>
                  {i === 0 && <span className="h-1.5 w-1.5 animate-pulse-dot bg-spice" />}
                </div>
                {p.title && (
                  <div className="relative mt-10 font-display text-sm font-bold uppercase tracking-[0.16em] text-amber-400/90">
                    “{p.title}”
                  </div>
                )}
                <div
                  className={`relative mt-3 font-display font-bold leading-none tracking-[0.04em] ${
                    i === 0 ? 'text-[clamp(2.8rem,4.6vw,4.6rem)] text-spice' : 'text-[clamp(2.3rem,3.6vw,3.6rem)] text-sand'
                  }`}
                >
                  {p.amountLabel}
                </div>
                <p className="relative mt-auto border-t border-amber-500/15 pt-5 text-sm text-sand/60">+ {p.perks}</p>
              </HudCard>
            </Reveal>
          ))}
        </div>

        <ul className="mt-5 grid gap-5 sm:grid-cols-2 md:mt-6 md:gap-6 lg:grid-cols-5">
          {others.map((p, i) => (
            <Reveal as="li" key={p.place} delay={i * 70} className={`h-full ${i === 0 ? 'sm:col-span-2 lg:col-span-1' : ''}`}>
              <HudCard className="flex h-full flex-col p-6">
                <span className="font-mono text-[10px] uppercase tracking-[0.25em] text-sand/40">{String(i + 4).padStart(2, '0')}</span>
                <span className="mt-4 text-base text-sand">{p.place}</span>
                {p.title && <span className="mt-1 font-mono text-[10px] uppercase tracking-[0.18em] text-amber-400/80">“{p.title}”</span>}
                <span className="mt-4 font-display text-xl font-bold tracking-[0.04em] text-sand">{p.amountLabel}</span>
                <span className="mt-auto pt-5 font-mono text-[10px] uppercase leading-relaxed tracking-[0.15em] text-sand/40">{p.perks}</span>
              </HudCard>
            </Reveal>
          ))}
        </ul>
      </Container>
    </Section>
  )
}
