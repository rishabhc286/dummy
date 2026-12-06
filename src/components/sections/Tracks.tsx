import { ArrowUpRight, Compass, Plane, Shield, Sparkles, type LucideIcon } from 'lucide-react'
import { tracks, type TrackIcon } from '../../data/hackathonData'
import { Container, Section } from '../ui/Container'
import { HudCard } from '../ui/HudCard'
import { Label } from '../ui/Label'
import { Reveal } from '../ui/Reveal'
import { RevealLines } from '../ui/RevealLines'

const ICONS: Record<TrackIcon, LucideIcon> = {
  sparkles: Sparkles,
  shield: Shield,
  plane: Plane,
  compass: Compass,
}

export function Tracks() {
  return (
    <Section id="tracks" tone="veil" fadeTop className="pb-28 md:pb-44">
      <Container>
        <div className="grid items-end gap-8 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <Label index="03">Tracks</Label>
            <RevealLines
              className="mt-8 font-display text-[clamp(2.6rem,6vw,6.2rem)] font-bold uppercase leading-[0.98] tracking-[0.06em] text-sand"
              lines={['Four paths', <span key="l2" className="text-sand/35">into the deep.</span>]}
            />
          </div>
          <Reveal className="lg:col-span-4">
            <p className="max-w-sm text-base leading-relaxed text-sand/55">
              Every project competes in one track and stays eligible for every overall prize.
            </p>
          </Reveal>
        </div>

        <ol className="mt-16 grid gap-5 md:mt-24 md:grid-cols-2 md:gap-6">
          {tracks.map((t, i) => {
            const Icon = ICONS[t.icon]
            return (
              <Reveal as="li" key={t.code} delay={i * 90} className="min-w-0">
                <HudCard className="flex h-full flex-col p-5 sm:p-7 md:p-10">
                  <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.25em] text-sand/45">
                    <span>
                      <span className="text-spice">{t.number}</span> // {t.code}
                    </span>
                    <span className="grid h-9 w-9 place-items-center border border-amber-500/25 text-spice transition-colors duration-500 group-hover/card:border-spice/60">
                      <Icon size={16} strokeWidth={1.6} />
                    </span>
                  </div>
                  <h3 className="mt-10 flex items-start justify-between gap-4 font-display text-[clamp(1.25rem,6.4vw,1.7rem)] font-bold uppercase leading-[1.05] tracking-[0.06em] text-sand [overflow-wrap:anywhere] md:text-[clamp(1.7rem,2.6vw,2.6rem)]">
                    {t.name}
                    <ArrowUpRight
                      aria-hidden
                      className="mt-1 hidden h-6 w-6 shrink-0 -rotate-45 md:block text-spice opacity-0 transition-all duration-500 ease-out-expo group-hover/card:rotate-0 group-hover/card:opacity-100"
                    />
                  </h3>
                  <p className="mt-4 font-mono text-[11px] uppercase tracking-[0.18em] text-amber-400/80">{t.tagline}</p>
                  <p className="mt-5 max-w-md leading-relaxed text-sand/65">{t.description}</p>
                  <div aria-hidden className="mt-auto flex items-center gap-3 pt-10 font-mono text-[9px] uppercase tracking-[0.3em] text-sand/30">
                    <span className="h-1.5 w-1.5 bg-spice/70" />
                    {t.number} / {String(tracks.length).padStart(2, '0')}
                    <span className="h-px flex-1 bg-amber-500/15" />
                  </div>
                </HudCard>
              </Reveal>
            )
          })}
        </ol>
      </Container>
    </Section>
  )
}
