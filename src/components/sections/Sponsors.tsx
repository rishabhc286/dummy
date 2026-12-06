import { registration, sponsors } from '../../data/hackathonData'
import { Button } from '../ui/Button'
import { Container, Section } from '../ui/Container'
import { Label } from '../ui/Label'
import { Reveal } from '../ui/Reveal'
import { RevealLines } from '../ui/RevealLines'

const TIER_SIZE = ['text-[clamp(1.6rem,3.4vw,3rem)]', 'text-[clamp(1.2rem,2vw,1.75rem)]', 'text-base md:text-lg']

export function Sponsors() {
  const all = sponsors.flatMap((t) => t.sponsors)
  return (
    <Section id="sponsors" className="overflow-hidden pb-28 md:pb-44">
      {/* Marquee of every house */}
      <div aria-hidden className="relative border-y border-sand/10 py-6 [mask-image:linear-gradient(90deg,transparent,black_12%,black_88%,transparent)]">
        <div className="flex w-max animate-marquee">
          {[0, 1].map((k) => (
            <div key={k} className="flex shrink-0 items-center">
              {all.map((name) => (
                <span key={name} className="flex items-center whitespace-nowrap font-display text-2xl font-bold uppercase tracking-[0.06em] text-sand/25 md:text-4xl">
                  {name}
                  <span className="mx-8 h-2 w-2 bg-spice/70 md:mx-12" />
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>

      <Container className="pt-28 md:pt-40">
        <div className="grid items-end gap-8 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <Label index="06">Sponsors</Label>
            <RevealLines
              className="mt-8 font-display text-[clamp(2.6rem,6vw,6.2rem)] font-bold uppercase leading-[0.98] tracking-[0.06em] text-sand"
              lines={['Allied', <span key="l2" className="text-sand/35">great houses.</span>]}
            />
          </div>
          <Reveal className="lg:col-span-4">
            <Button cta={registration.secondaryCta} variant="ghost" />
          </Reveal>
        </div>

        <div className="mt-16 md:mt-24">
          {sponsors.map((tier, ti) => (
            <Reveal key={tier.tier} delay={ti * 90}>
              <div className="grid gap-6 border-t border-sand/15 py-10 md:grid-cols-[14rem_1fr] md:py-12">
                <div className="font-mono text-[11px] uppercase tracking-[0.25em] text-sand/45">
                  <span className="text-spice">T{ti + 1}</span> — {tier.tier}
                </div>
                <ul className="flex flex-wrap gap-x-10 gap-y-5 md:gap-x-14">
                  {tier.sponsors.map((name) => (
                    <li
                      key={name}
                      className={`${ti < 2 ? 'font-display font-bold uppercase tracking-[0.06em]' : 'font-mono uppercase tracking-[0.15em]'} ${TIER_SIZE[ti]} text-sand/70 transition-colors duration-300 hover:text-sand`}
                    >
                      {name}
                    </li>
                  ))}
                </ul>
              </div>
            </Reveal>
          ))}
        </div>
      </Container>
    </Section>
  )
}
