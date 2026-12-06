import { ArrowUpRight } from 'lucide-react'
import { contact, event, modelCredits, navLinks, registration } from '../../data/hackathonData'
import { LogoMark } from '../Nav'
import { Button } from '../ui/Button'
import { Container } from '../ui/Container'
import { Reveal } from '../ui/Reveal'
import { RevealLines } from '../ui/RevealLines'

/** Final screen: the desert opens up again behind the call to action, then the footer. */
export function Footer() {
  const contacts = [
    { k: 'General', v: contact.email, href: `mailto:${contact.email}` },
    { k: 'Sponsors', v: contact.sponsorEmail, href: `mailto:${contact.sponsorEmail}` },
    { k: 'Phone', v: contact.phone, href: `tel:${contact.phone.replace(/[^\d+]/g, '')}` },
  ]

  return (
    <footer id="enlist" className="relative">
      <section className="relative flex min-h-[110svh] items-end overflow-hidden pb-20 md:pb-28">
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-64 bg-gradient-to-b from-obsidian to-transparent" />
        <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-[65%] bg-gradient-to-t from-obsidian via-obsidian/75 to-transparent" />
        <Container className="relative">
          <Reveal>
            <p className="font-mono text-[11px] uppercase tracking-[0.3em] text-sand/70">
              <span className="text-spice">(08)</span> — Enlist · Registration closes {registration.deadline}
            </p>
          </Reveal>
          <RevealLines
            stagger={130}
            className="mt-8 font-display text-[clamp(3.4rem,11.5vw,12rem)] font-bold uppercase leading-[0.8] tracking-[0.06em] text-sand"
            lines={['The spice', <span key="l2" className="text-spice">must flow.</span>]}
          />
          <Reveal delay={250} className="mt-12 flex flex-wrap gap-3">
            <Button cta={registration.primaryCta} size="lg" />
            <Button cta={registration.mentorCta} variant="ghost" size="lg" />
          </Reveal>
        </Container>
      </section>

      <div className="relative bg-obsidian">
        <Container className="border-t border-sand/15 py-16 md:py-20">
          <div className="grid gap-12 md:grid-cols-12">
            <div className="md:col-span-5">
              <div className="flex items-center gap-3">
                <LogoMark className="h-9 w-9 text-sand" />
                <span className="font-display text-base font-bold text-sand">{event.shortName}</span>
              </div>
              <p className="mt-6 max-w-sm text-sm leading-relaxed text-sand/50">
                {event.dates} · {event.venue}, {event.address}
              </p>
            </div>
            <div className="md:col-span-3">
              <div className="font-mono text-[10px] uppercase tracking-[0.28em] text-sand/40">Navigate</div>
              <ul className="mt-5 grid grid-cols-2 gap-y-2.5 text-sm">
                {navLinks.map((l) => (
                  <li key={l.id}>
                    <a href={`#${l.id}`} className="text-sand/70 transition-colors hover:text-spice">
                      {l.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
            <div className="md:col-span-4">
              <div className="font-mono text-[10px] uppercase tracking-[0.28em] text-sand/40">Comms</div>
              <ul className="mt-5 space-y-2.5 text-sm">
                {contacts.map((c) => (
                  <li key={c.k} className="flex justify-between gap-4">
                    <span className="text-sand/40">{c.k}</span>
                    <a href={c.href} className="text-sand/80 transition-colors hover:text-spice">
                      {c.v}
                    </a>
                  </li>
                ))}
              </ul>
              <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2">
                {contact.socials.map((s) => (
                  <li key={s.label}>
                    <a
                      href={s.href}
                      target="_blank"
                      rel="noreferrer"
                      className="group inline-flex items-center gap-1 font-mono text-[11px] uppercase tracking-[0.18em] text-sand/70 hover:text-spice"
                    >
                      {s.label}
                      <ArrowUpRight size={12} className="transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Container>

        <div aria-hidden className="overflow-hidden">
          <div className="select-none whitespace-nowrap text-center font-display text-[17.5vw] font-bold uppercase leading-[0.98] tracking-[0.06em] text-sand/[0.06]">
            Arrakis
          </div>
        </div>

        <Container className="flex flex-col gap-4 border-t border-sand/10 py-6 font-mono text-[10px] uppercase tracking-[0.2em] text-sand/35 md:flex-row md:items-start md:justify-between">
          <span className="shrink-0">
            © {event.year} {contact.organizer}
          </span>
          <p className="leading-relaxed md:max-w-3xl md:text-center">
            3D models:{' '}
            {modelCredits.map((m, i) => (
              <span key={m.href}>
                {i > 0 && ' · '}
                <a href={m.href} target="_blank" rel="noreferrer" className="underline-offset-2 hover:text-spice hover:underline">
                  “{m.title}”
                </a>{' '}
                by {m.author}, licensed{' '}
                <a href={m.licenseHref} target="_blank" rel="noreferrer" className="hover:text-spice">
                  {m.license}
                </a>
              </span>
            ))}
          </p>
          <a href={contact.codeOfConduct} target="_blank" rel="noreferrer" className="shrink-0 hover:text-spice">
            Code of Conduct
          </a>
        </Container>
      </div>
    </footer>
  )
}
