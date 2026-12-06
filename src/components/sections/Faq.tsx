import { useId, useState } from 'react'
import { contact, faqs } from '../../data/hackathonData'
import { Container, Section } from '../ui/Container'
import { Label } from '../ui/Label'
import { Reveal } from '../ui/Reveal'
import { RevealLines } from '../ui/RevealLines'

export function Faq() {
  const [open, setOpen] = useState<number | null>(0)
  const baseId = useId()

  return (
    <Section id="faq" className="pb-28 md:pb-44">
      <Container>
        <div className="grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <Label index="07">FAQ</Label>
            <RevealLines
              className="mt-8 font-display text-[clamp(2.6rem,5vw,5rem)] font-bold uppercase leading-[0.98] tracking-[0.06em] text-sand"
              lines={['Field', <span key="l2" className="text-sand/35">intel.</span>]}
            />
            <Reveal>
              <p className="mt-8 max-w-xs text-sand/55">
                Still lost in the dunes?{' '}
                <a href={`mailto:${contact.email}`} className="text-sand underline decoration-spice underline-offset-4 hover:text-spice">
                  {contact.email}
                </a>
              </p>
            </Reveal>
          </div>

          <Reveal className="lg:col-span-8">
            <div className="border-b border-sand/15">
              {faqs.map((f, i) => {
                const isOpen = open === i
                const panelId = `${baseId}-a${i}`
                return (
                  <div key={f.question} className="border-t border-sand/15">
                    <h3>
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        aria-controls={panelId}
                        onClick={() => setOpen(isOpen ? null : i)}
                        className="group grid w-full grid-cols-[3rem_1fr_1.5rem] items-center gap-4 py-6 text-left md:py-7"
                      >
                        <span className="font-mono text-[11px] text-spice">{String(i + 1).padStart(2, '0')}</span>
                        <span
                          className={`font-display text-lg font-medium tracking-[0.06em] transition-colors md:text-2xl ${
                            isOpen ? 'text-sand' : 'text-sand/65 group-hover:text-sand'
                          }`}
                        >
                          {f.question}
                        </span>
                        <span aria-hidden className="relative h-4 w-4 justify-self-end">
                          <span className="absolute left-0 top-1/2 h-px w-4 bg-sand/70" />
                          <span
                            className={`absolute left-1/2 top-0 h-4 w-px bg-sand/70 transition-transform duration-500 ease-out-expo ${isOpen ? 'scale-y-0' : ''}`}
                          />
                        </span>
                      </button>
                    </h3>
                    <div
                      id={panelId}
                      role="region"
                      className={`grid transition-[grid-template-rows] duration-500 ease-out-expo ${isOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}
                    >
                      <div className="overflow-hidden">
                        <p className="max-w-2xl pb-7 pl-16 text-base leading-relaxed text-sand/60 md:text-lg">{f.answer}</p>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </Reveal>
        </div>
      </Container>
    </Section>
  )
}
