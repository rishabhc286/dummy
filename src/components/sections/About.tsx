import { about, event } from '../../data/hackathonData'
import { Container, Section } from '../ui/Container'
import { CountUp } from '../ui/CountUp'
import { HudCard } from '../ui/HudCard'
import { Label } from '../ui/Label'
import { Reveal } from '../ui/Reveal'
import { RevealLines } from '../ui/RevealLines'

/** Split the briefing into its lead sentence (set large) and the rest. */
function splitLead(text: string) {
  const i = text.indexOf('. ')
  return i === -1 ? [text, ''] : [text.slice(0, i + 1), text.slice(i + 2)]
}

export function About() {
  const [lead, body] = splitLead(about.body)
  const facts = [
    { k: 'Location', v: event.address },
    { k: 'Team size', v: event.teamSize },
    { k: 'Entry', v: event.entryFee },
  ]

  return (
    <Section id="about" fadeTop className="py-28 md:py-44">
      <Container>
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-3">
            <Label index="01">Briefing</Label>
          </div>
          <div className="lg:col-span-9">
            <RevealLines
              as="p"
              lines={[lead]}
              className="font-display text-[clamp(1.9rem,4vw,4.1rem)] font-normal leading-[1.05] tracking-[0.06em] text-sand"
            />
            <div className="mt-12 grid gap-10 md:grid-cols-2">
              <Reveal>
                <p className="max-w-xl text-lg leading-relaxed text-sand/60">{body}</p>
              </Reveal>
              <Reveal delay={120}>
                <dl className="border-t border-sand/15">
                  {facts.map((f) => (
                    <div key={f.k} className="grid grid-cols-[7rem_1fr] gap-4 border-b border-sand/15 py-3.5">
                      <dt className="font-mono text-[10px] uppercase tracking-[0.28em] text-sand/40">{f.k}</dt>
                      <dd className="text-sm text-sand/85">{f.v}</dd>
                    </div>
                  ))}
                </dl>
              </Reveal>
            </div>
          </div>
        </div>

        <dl className="mt-24 grid grid-cols-2 gap-3 md:mt-36 md:grid-cols-3 md:gap-4 lg:grid-cols-5">
          {about.stats.map((s, i) => (
            <Reveal key={s.label} delay={i * 90} className={i === about.stats.length - 1 ? 'col-span-2 md:col-span-1' : ''}>
              <HudCard className="flex h-full flex-col justify-between gap-6 px-5 py-6 md:px-6 md:py-8">
                <dt className="font-mono text-[10px] uppercase tracking-[0.25em] text-desert">{s.label}</dt>
                <dd className="whitespace-nowrap font-display text-[clamp(1.9rem,2.7vw,2.9rem)] font-bold leading-none tracking-[0.02em] text-sand">
                  <CountUp value={s.value} />
                </dd>
              </HudCard>
            </Reveal>
          ))}
        </dl>
      </Container>
    </Section>
  )
}
