import { event, schedule, scheduleNote } from '../../data/hackathonData'
import { Container, Section } from '../ui/Container'
import { HudCard } from '../ui/HudCard'
import { Label } from '../ui/Label'
import { Reveal } from '../ui/Reveal'
import { RevealLines } from '../ui/RevealLines'

export function Schedule() {
  return (
    <Section id="schedule" tone="veil" fadeTop className="py-28 md:py-44">
      <Container>
        <div className="grid items-end gap-8 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <Label index="04">Schedule</Label>
            <RevealLines
              className="mt-8 font-display text-[clamp(2.6rem,6vw,6.2rem)] font-bold uppercase leading-[0.98] tracking-[0.06em] text-sand"
              lines={[`${event.duration},`, <span key="l2" className="text-sand/35">minute by minute.</span>]}
            />
          </div>
          <Reveal className="lg:col-span-4">
            <p className="max-w-sm text-base leading-relaxed text-sand/55">{scheduleNote}</p>
          </Reveal>
        </div>

        <div className="mt-16 grid gap-6 md:mt-24 lg:grid-cols-2">
          {schedule.map((day, di) => (
            <Reveal key={day.label} delay={di * 120} className="h-full">
              <HudCard className="h-full">
                <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2 border-b border-amber-500/20 px-6 py-6 md:px-8">
                  <div>
                    <div className="font-mono text-[10px] uppercase tracking-[0.3em] text-spice">T-{String(di + 1).padStart(2, '0')}</div>
                    <h3 className="mt-2 whitespace-nowrap font-display text-3xl font-bold uppercase tracking-[0.08em] text-sand md:text-4xl">{day.label}</h3>
                  </div>
                  <span className="ml-auto text-right font-mono text-[10px] uppercase tracking-[0.22em] text-sand/45">{day.date}</span>
                </div>
                <ol className="relative px-6 py-3 md:px-8">
                  <span aria-hidden className="absolute bottom-6 left-[calc(1.5rem+4.75rem+0.5rem)] top-6 w-px bg-amber-500/15 md:left-[calc(2rem+4.75rem+0.5rem)]" />
                  {day.items.map((item) => (
                    <li key={`${item.time}-${item.title}`} className="group/row relative grid grid-cols-[4.75rem_1fr] items-baseline gap-4 py-3.5">
                      <time className={`font-mono text-sm tabular-nums ${item.highlight ? 'text-spice' : 'text-amber-400/75'}`}>{item.time}</time>
                      <span
                        aria-hidden
                        className={`absolute left-[calc(4.75rem+0.5rem-3px)] top-[1.35rem] h-[7px] w-[7px] border ${
                          item.highlight ? 'animate-pulse-dot border-spice bg-spice' : 'border-amber-500/40 bg-obsidian transition-colors group-hover/row:border-spice'
                        }`}
                      />
                      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 pl-4">
                        <span
                          className={
                            item.highlight
                              ? 'font-display text-base font-bold uppercase tracking-[0.1em] text-sand'
                              : 'text-[15px] text-sand/80 transition-colors group-hover/row:text-sand'
                          }
                        >
                          {item.title}
                        </span>
                        <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-sand/35">{item.location}</span>
                      </div>
                    </li>
                  ))}
                </ol>
              </HudCard>
            </Reveal>
          ))}
        </div>
      </Container>
    </Section>
  )
}
