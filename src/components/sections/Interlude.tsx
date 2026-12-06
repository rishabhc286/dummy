import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useEffect, useRef, useState } from 'react'
import { event, interlude } from '../../data/hackathonData'
import { Container, Section } from '../ui/Container'
import { Reveal } from '../ui/Reveal'
import { RevealLines } from '../ui/RevealLines'

gsap.registerPlugin(ScrollTrigger)

const bare = (word: string) => word.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')
const isLit = (word: string) => interlude.lit.includes(bare(word))

function usePrefersReducedMotion() {
  const [reduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  return reduced
}

/** Shades that keep the type legible over the bright horizon. */
function Shades() {
  return (
    <>
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-56 bg-gradient-to-b from-obsidian to-transparent" />
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-obsidian to-transparent" />
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_70%_45%_at_50%_50%,color-mix(in_srgb,var(--color-obsidian)_60%,transparent),transparent_80%)]" />
    </>
  )
}

function Kicker() {
  return (
    <p className="font-mono text-[11px] uppercase tracking-[0.35em] text-sand/70">
      <span className="text-spice">◆</span> {interlude.kicker} <span className="text-spice">◆</span>
    </p>
  )
}

/** Circular badge: the ring text turns slowly around a fixed center mark. */
function Badge() {
  return (
    <div aria-hidden className="relative h-28 w-28 shrink-0 md:h-36 md:w-36">
      <svg viewBox="0 0 200 200" className="absolute inset-0 h-full w-full animate-spin-slow">
        <defs>
          <path id="interlude-ring" d="M100,100 m-78,0 a78,78 0 1,1 156,0 a78,78 0 1,1 -156,0" />
        </defs>
        <circle cx="100" cy="100" r="96" fill="none" stroke="currentColor" strokeOpacity="0.18" strokeWidth="1" className="text-sand" />
        <text className="fill-sand/70 font-mono text-[15px] uppercase" letterSpacing="3.2">
          <textPath href="#interlude-ring" textLength="486" lengthAdjust="spacing">
            {interlude.badgeRing}
          </textPath>
        </text>
      </svg>
      <span className="absolute inset-0 flex items-center justify-center font-display text-2xl font-bold tracking-[0.06em] text-desert md:text-3xl">
        {interlude.badgeCenter}
      </span>
    </div>
  )
}

/**
 * A window onto the desert mid-journey: the tagline, set huge, slides sideways while
 * the section is pinned; each word brightens as it crosses into view. The monoliths
 * rise behind it. Reduced motion gets the original stacked, static quote.
 */
export function Interlude() {
  return usePrefersReducedMotion() ? <StaticInterlude /> : <SlidingInterlude />
}

function SlidingInterlude() {
  const root = useRef<HTMLElement>(null)
  const track = useRef<HTMLHeadingElement>(null)
  const bar = useRef<HTMLSpanElement>(null)
  const words = interlude.line.split(' ')

  useEffect(() => {
    const section = root.current
    const line = track.current
    if (!section || !line) return

    const spans = Array.from(line.querySelectorAll<HTMLElement>('[data-word]'))
    let centers: number[] = []
    const distance = () => Math.max(0, line.scrollWidth - window.innerWidth)
    // One extra screen of scroll per screen of travel, plus the pinned screen itself.
    const size = () => (section.style.height = `${distance() + window.innerHeight}px`)
    const measure = () => (centers = spans.map((s) => s.offsetLeft + s.offsetWidth / 2))
    const light = () => {
      const x = Number(gsap.getProperty(line, 'x')) || 0
      const vw = window.innerWidth
      spans.forEach((s, i) => {
        const t = Math.min(1, Math.max(0, (vw * 0.9 - (centers[i] + x)) / (vw * 0.3)))
        s.style.opacity = String(0.16 + 0.84 * t)
      })
    }

    size()
    measure()
    const tween = gsap.to(line, {
      x: () => -distance(),
      ease: 'none',
      onUpdate: light,
      scrollTrigger: {
        trigger: section,
        start: 'top top',
        end: () => `+=${distance()}`,
        scrub: 0.6,
        invalidateOnRefresh: true,
        onRefreshInit: size,
        onRefresh: () => {
          measure()
          light()
        },
        onUpdate: (st) => {
          if (bar.current) bar.current.style.transform = `scaleX(${st.progress})`
        },
      },
    })
    light()

    // Webfont swap changes the line's width.
    const ro = new ResizeObserver(() => ScrollTrigger.refresh())
    ro.observe(line)
    return () => {
      ro.disconnect()
      tween.scrollTrigger?.kill()
      tween.kill()
      section.style.height = ''
    }
  }, [])

  return (
    <section ref={root} aria-label={interlude.line} className="relative h-[250svh]">
      <div className="sticky top-0 flex h-[100svh] flex-col justify-between overflow-hidden">
        <Shades />
        <Container className="relative pt-28 md:pt-32">
          <Reveal>
            <Kicker />
          </Reveal>
        </Container>

        <h2
          ref={track}
          className="relative w-max whitespace-nowrap px-6 font-display text-[clamp(4.5rem,15vw,16rem)] font-bold uppercase leading-none tracking-[0.06em] text-sand will-change-transform md:px-10"
        >
          {words.map((w, i) => (
            <span key={i}>
              <span data-word className={`inline-block ${isLit(w) ? 'text-desert' : ''}`} style={{ opacity: 0.16 }}>
                {w}
              </span>
              {i < words.length - 1 ? ' ' : ''}
            </span>
          ))}
        </h2>

        <Container className="relative flex items-end justify-between gap-8 pb-10 md:pb-14">
          <div className="flex-1">
            <p className="font-mono text-[11px] uppercase tracking-[0.3em] text-sand/60">— {event.name}</p>
            <span aria-hidden className="mt-5 block h-px max-w-md bg-sand/15">
              <span ref={bar} className="block h-full origin-left bg-spice" style={{ transform: 'scaleX(0)' }} />
            </span>
          </div>
          <Badge />
        </Container>
      </div>
    </section>
  )
}

/** Split a sentence into two balanced lines at the word boundary nearest the middle. */
function twoLines(text: string): [string, string] {
  const words = text.split(' ')
  let best = 1
  let bestDiff = Infinity
  for (let i = 1; i < words.length; i++) {
    const diff = Math.abs(words.slice(0, i).join(' ').length - words.slice(i).join(' ').length)
    if (diff < bestDiff) {
      bestDiff = diff
      best = i
    }
  }
  return [words.slice(0, best).join(' '), words.slice(best).join(' ')]
}

function StaticInterlude() {
  const [a, b] = twoLines(interlude.line)
  return (
    <Section tone="clear" className="flex min-h-[120svh] items-center overflow-hidden">
      <Shades />
      <Container className="relative text-center">
        <Reveal>
          <Kicker />
        </Reveal>
        <RevealLines
          stagger={140}
          className="mx-auto mt-8 max-w-[16ch] font-display text-[clamp(2.4rem,7vw,7.4rem)] font-bold uppercase leading-[0.9] tracking-[0.06em] text-sand"
          lines={[a, <span key="l2" className="text-desert">{b}</span>]}
        />
        <Reveal delay={300}>
          <p className="mt-10 font-mono text-[11px] uppercase tracking-[0.3em] text-sand/60">— {event.name}</p>
        </Reveal>
      </Container>
    </Section>
  )
}
