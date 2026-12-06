import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { usePlanetTheme } from '../../context/planetTheme'
import { thumper as copy } from '../../data/hackathonData'
import { summon, thump, thumper } from '../../lib/thumper'
import { Container } from '../ui/Container'
import { HudCard } from '../ui/HudCard'
import { Label } from '../ui/Label'
import { Reveal } from '../ui/Reveal'
import { RevealLines } from '../ui/RevealLines'

/** Seismograph samples kept on screen. */
const SAMPLES = 160
/** Auto-repeat interval while the button is held: a perfectly steady beat (ms). */
const HOLD_BEAT = 520
/** Idle time before the meter starts draining (ms), and the drain rate (per second). */
const IDLE_MS = 1200
const DRAIN = 0.12
/** The answer holds the meter full at least this long (ms). */
const ANSWER_MS = 4500

type Answer = 'arrakis' | 'caladan' | 'static'

interface ThumperProps {
  /** False when the 3D scene isn't rendered (no WebGL / reduced motion). */
  sceneLive: boolean
}

/**
 * Field test: thump the sand in rhythm and the meter climbs toward "worm sign".
 * When it fills, the scene answers — a worm breaches nearby on Arrakis, lightning
 * strikes on Caladan. Each thump also jolts the camera and spikes the seismograph.
 */
export function Thumper({ sceneLive }: ThumperProps) {
  const { planet } = usePlanetTheme()
  const root = useRef<HTMLElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const fill = useRef<HTMLSpanElement>(null)
  const readout = useRef<HTMLSpanElement>(null)
  const hold = useRef(0)
  const [stage, setStage] = useState(0)
  const [answer, setAnswer] = useState<Answer | null>(null)
  const [beat, setBeat] = useState(0)

  // Mutable loop state (no re-render per frame).
  const s = useRef({
    meter: 0,
    last: 0,
    gap: 0,
    spike: 0,
    answeredAt: 0,
    answer: null as Answer | null,
    stage: 0,
    trace: new Float32Array(SAMPLES),
    head: 0,
  })
  const planetRef = useRef(planet)
  useEffect(() => {
    planetRef.current = planet
  }, [planet])

  const doThump = () => {
    const st = s.current
    const now = performance.now()
    const gap = now - st.last
    let gain = 0.1
    // A steady beat carries further; mashing barely registers.
    if (st.gap > 0 && gap > 250 && gap < 1400 && Math.abs(gap - st.gap) < st.gap * 0.22) gain += 0.08
    if (gap < 140) gain = 0.02
    st.gap = gap
    st.last = now
    st.spike = 1
    thump(0.6 + st.meter * 0.4)
    setBeat((b) => b + 1)
    if (st.answer) return
    st.meter = Math.min(1, st.meter + gain)
    if (st.meter >= 1) {
      const a: Answer = !sceneLive ? 'static' : planetRef.current === 'caladan' ? 'caladan' : 'arrakis'
      if (a !== 'static') summon()
      st.answer = a
      st.answeredAt = now
      setAnswer(a)
    }
  }

  const stopHold = () => {
    window.clearInterval(hold.current)
    hold.current = 0
  }
  const onPointerDown = (e: PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    doThump()
    stopHold()
    hold.current = window.setInterval(doThump, HOLD_BEAT)
  }
  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key !== ' ' && e.key !== 'Enter') return
    e.preventDefault()
    if (!e.repeat) doThump()
  }

  useEffect(() => stopHold, [])

  // Seismograph + meter loop, only while the section is on screen.
  useEffect(() => {
    const el = root.current
    const cv = canvas.current
    if (!el || !cv) return
    const ctx = cv.getContext('2d')
    if (!ctx) return
    let raf = 0
    let prev = 0
    let frame = 0
    let stroke = ''
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const resize = () => {
      cv.width = Math.round(cv.clientWidth * dpr)
      cv.height = Math.round(cv.clientHeight * dpr)
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(cv)

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick)
      const st = s.current
      const dt = prev ? Math.min((now - prev) / 1000, 0.1) : 0
      prev = now

      // Meter: drains when idle; an answer holds it full until the scene is done.
      if (st.answer) {
        const sceneBusy = st.answer === 'arrakis' && (thumper.requested || thumper.wormActive)
        if (now - st.answeredAt > ANSWER_MS && !sceneBusy) {
          st.answer = null
          st.meter = 0.6
          st.last = now
          setAnswer(null)
        }
      } else if (now - st.last > IDLE_MS) {
        st.meter = Math.max(0, st.meter - DRAIN * dt)
      }
      const stage = Math.min(copy.levels.length - 1, Math.floor(st.meter * copy.levels.length))
      if (stage !== st.stage) {
        st.stage = stage
        setStage(stage)
      }
      if (fill.current) fill.current.style.transform = `scaleX(${st.meter})`
      if (readout.current) readout.current.textContent = st.meter.toFixed(2)

      // Seismograph: background tremor grows with the meter; thumps spike it.
      const tremor = 0.04 + st.meter * 0.22 + (st.answer ? 0.35 : 0)
      st.trace[st.head] =
        st.spike * Math.sin(now * 0.09) * 0.95 + (Math.random() - 0.5) * tremor + Math.sin(now * 0.011) * tremor * 0.4
      st.head = (st.head + 1) % SAMPLES
      st.spike *= Math.exp(-dt * 9)

      if (frame++ % 30 === 0) stroke = getComputedStyle(cv).color
      const w = cv.width
      const h = cv.height
      ctx.clearRect(0, 0, w, h)
      ctx.globalAlpha = 0.25
      ctx.fillStyle = stroke
      ctx.fillRect(0, Math.round(h / 2), w, 1)
      ctx.globalAlpha = 1
      ctx.strokeStyle = stroke
      ctx.lineWidth = dpr
      ctx.beginPath()
      for (let i = 0; i < SAMPLES; i++) {
        const v = st.trace[(st.head + i) % SAMPLES]
        const x = (i / (SAMPLES - 1)) * w
        const y = h / 2 - Math.max(-1, Math.min(1, v)) * h * 0.45
        if (i === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
      ctx.stroke()
    }

    const io = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(raf)
      prev = 0
      if (entry.isIntersecting) raf = requestAnimationFrame(tick)
    })
    io.observe(el)
    return () => {
      io.disconnect()
      ro.disconnect()
      cancelAnimationFrame(raf)
    }
  }, [])

  const status =
    answer === 'arrakis'
      ? copy.answerArrakis
      : answer === 'caladan'
        ? copy.answerCaladan
        : answer === 'static'
          ? copy.answerStatic
          : copy.levels[stage]

  return (
    <section ref={root} id="thumper" aria-label={copy.heading} className="relative flex min-h-[110svh] flex-col justify-between overflow-hidden">
      {/* Shade the copy (top-left) and the console (bottom); the middle stays open for the answer. */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-gradient-to-b from-obsidian via-obsidian/60 to-transparent" />
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-80 bg-gradient-to-t from-obsidian via-obsidian/70 to-transparent" />
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[linear-gradient(90deg,color-mix(in_srgb,var(--color-obsidian)_70%,transparent)_0%,transparent_45%)]" />

      <Container className="relative pt-24 md:pt-40">
        <Label>{copy.label}</Label>
        <RevealLines
          className="mt-5 max-w-[12ch] font-display md:mt-8 text-[clamp(2.4rem,5.4vw,5.6rem)] font-bold uppercase leading-[0.95] tracking-[0.06em] text-sand"
          lines={[copy.heading]}
        />
        <Reveal delay={150}>
          <p className="mt-5 max-w-md text-base leading-relaxed text-sand/70 md:mt-8 md:text-lg">{copy.body}</p>
        </Reveal>
      </Container>

      <Container className="relative pb-10 pt-16 md:pb-20 md:pt-24">
        <Reveal>
          <HudCard className="grid max-w-4xl grid-cols-[6.5rem_1fr] gap-4 p-4 md:grid-cols-[auto_1fr] md:gap-8 md:p-6">
            {/* The thumper: a piston that drops on every beat. */}
            <button
              type="button"
              onPointerDown={onPointerDown}
              onPointerUp={stopHold}
              onPointerCancel={stopHold}
              onLostPointerCapture={stopHold}
              onKeyDown={onKeyDown}
              onContextMenu={(e) => e.preventDefault()}
              aria-describedby="thumper-hint"
              className="scanlines group relative flex h-full min-h-28 w-full touch-none select-none flex-col items-center justify-end gap-2 overflow-hidden bg-spice pb-3 font-mono text-[11px] font-bold uppercase tracking-[0.24em] text-obsidian md:min-h-0 md:w-40 md:gap-3 md:pb-4 md:text-[12px] md:tracking-[0.28em]"
            >
              <span aria-hidden className="absolute inset-x-0 top-0 flex h-[58%] justify-center overflow-hidden">
                <span key={beat} className="flex animate-thump flex-col items-center">
                  <span className="h-8 w-[3px] bg-obsidian/70 md:h-16" />
                  <span className="h-2.5 w-8 bg-obsidian md:h-3 md:w-10" />
                </span>
              </span>
              <span aria-hidden className="h-px w-12 bg-obsidian/40 md:w-16" />
              <span className="relative">{copy.button}</span>
            </button>

            <div className="flex min-w-0 flex-col gap-3 md:gap-4">
              <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.28em] text-sand/50">
                <span className="flex items-center gap-2">
                  <span className="h-1.5 w-1.5 animate-pulse-dot bg-spice" />
                  <span className="hidden min-[360px]:inline">Seismic</span>
                </span>
                <span className="whitespace-nowrap tabular-nums">
                  Amp <span ref={readout}>0.00</span>
                </span>
              </div>
              <canvas ref={canvas} aria-hidden className="h-10 w-full text-desert md:h-20" />

              {/* Meter: one segment per level. */}
              <div>
                <span aria-hidden className="relative block h-1 bg-sand/10">
                  <span ref={fill} className="block h-full origin-left bg-desert" style={{ transform: 'scaleX(0)' }} />
                  {/* Level boundaries — the phone stand-in for the labels below. */}
                  {[1, 2, 3, 4].map((i) => (
                    <span key={i} className="absolute -top-1 h-3 w-px bg-sand/25 sm:hidden" style={{ left: `${i * 20}%` }} />
                  ))}
                </span>
                <ol aria-hidden className="mt-2 hidden grid-cols-5 gap-2 font-mono text-[9px] uppercase tracking-[0.16em] sm:grid">
                  {copy.levels.map((l, i) => (
                    <li key={l} className={`truncate transition-colors duration-300 ${i <= stage ? (i === copy.levels.length - 1 ? 'text-spice' : 'text-sand/80') : 'text-sand/30'}`}>
                      {l}
                    </li>
                  ))}
                </ol>
              </div>

              <div className="flex flex-col gap-1.5 border-t border-sand/10 pt-3">
                <p aria-live="polite" className={`font-display text-base uppercase tracking-[0.06em] md:text-lg ${answer ? 'text-spice' : 'text-sand'}`}>
                  {status}
                </p>
                <p id="thumper-hint" className="font-mono text-[10px] uppercase tracking-[0.2em] text-sand/45">
                  {copy.hint}
                </p>
              </div>
            </div>
          </HudCard>
        </Reveal>
      </Container>
    </section>
  )
}
