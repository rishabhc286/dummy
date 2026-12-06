// Organic ink-bleed planet transition.
//
// Shape logic adapted from codemure-official/ink-bleed-theme-changer (MIT, © 2026 Codemure):
// the frontier is a base circle growing with power3.out, pushed around by low-frequency
// lobes (anisotropy, so even a tiny drop is lopsided) and boiling higher-frequency blob
// noise, plus tapered tendrils that curl as they extend; a late "cleanup" reach guarantees
// full coverage at the end. The original composites two html2canvas snapshots in WebGL2;
// that can't capture our live three.js canvas, so here the same frontier drives:
//   1. a View Transitions API reveal: the live new page (`::view-transition-new(root)`)
//      is clipped to the ink polygon, over a frozen snapshot of the old page;
//   2. a glowing leading edge + speckles drawn on <PlanetaryTransitionOverlay>'s canvas,
//      which has its own view-transition-name so it renders live above both.
// Without the View Transitions API the canvas floods the screen with ink instead.

import type { Planet } from './planet'

export const INK_DURATION_MS = 1000

/** Frontier vertices (polygon resolution). */
const SEGMENTS = 320
/** WAAPI keyframes for the clip (linear between them; the easing is baked into the shape). */
const KEYFRAMES = 40
/** Glowing leading edge, keyed by the planet being revealed. */
export const RIM_COLOR: Record<Planet, string> = { arrakis: '#FF6B00', caladan: '#38BDF8' }
/** Ink fill for the no-View-Transitions fallback: the destination page background. */
const INK_FILL: Record<Planet, string> = { arrakis: '#0D0907', caladan: '#050C14' }

const SPREAD = { growth: 0.7, cleanupFrom: 0.45, cleanupReach: 0.4, cleanupPow: 2 }
const A_LOBE = 0.22
const A_BLOB = 0.2
const TENDRIL_REACH = 0.24

interface Harmonic {
  k: number
  amp: number
  phase: number
  drift: number
}
interface Tendril {
  angle: number
  len: number
  curl: number
}
interface Speck {
  index: number
  ahead: number
  size: number
  born: number
}
interface InkShape {
  cx: number
  cy: number
  maxDist: number
  lobes: Harmonic[]
  blob: Harmonic[]
  tendrils: Tendril[]
  specks: Speck[]
}

const TAU = Math.PI * 2
const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1)
  return t * t * (3 - 2 * t)
}

function harmonics(from: number, to: number, falloff: number): Harmonic[] {
  const out: Harmonic[] = []
  let total = 0
  for (let k = from; k <= to; k++) {
    const amp = (0.4 + Math.random() * 0.6) / Math.pow(k, falloff)
    total += amp
    out.push({ k, amp, phase: Math.random() * TAU, drift: (Math.random() - 0.5) * 1.4 })
  }
  // Normalised to [-1, 1] at worst; random phases keep the typical value much smaller.
  for (const h of out) h.amp /= total
  return out
}

function makeShape(cx: number, cy: number): InkShape {
  const w = window.innerWidth
  const h = window.innerHeight
  const maxDist = Math.max(Math.hypot(cx, cy), Math.hypot(w - cx, cy), Math.hypot(cx, h - cy), Math.hypot(w - cx, h - cy)) + 4
  const tendrils: Tendril[] = []
  const n = 7 + Math.floor(Math.random() * 4)
  for (let i = 0; i < n; i++) {
    tendrils.push({
      angle: ((i + Math.random() * 0.7) / n) * TAU,
      len: 0.35 + Math.random() * 0.65,
      curl: (Math.random() - 0.5) * 0.7,
    })
  }
  const specks: Speck[] = []
  for (let i = 0; i < 90; i++) {
    specks.push({
      index: Math.floor(Math.random() * SEGMENTS),
      ahead: 3 + Math.pow(Math.random(), 1.6) * 34,
      size: 0.6 + Math.random() * 2.2,
      born: 0.05 + Math.random() * 0.7,
    })
  }
  return { cx, cy, maxDist, lobes: harmonics(1, 4, 0.5), blob: harmonics(5, 22, 1.15), tendrils, specks }
}

const sumHarmonics = (hs: Harmonic[], theta: number, t: number) => {
  let s = 0
  for (const h of hs) s += h.amp * Math.sin(h.k * theta + h.phase + h.drift * t)
  return s
}

/** Frontier radius (CSS px from the click) for every vertex at linear time u ∈ [0, 1]. */
function frontier(shape: InkShape, u: number, out: Float32Array) {
  const t = u * (INK_DURATION_MS / 1000)
  const progress = 1 - Math.pow(1 - u, 3) // power3.out
  const R = progress * shape.maxDist * SPREAD.growth
  const ramp = Math.max(0, (u - SPREAD.cleanupFrom) / (1 - SPREAD.cleanupFrom))
  const cleanup = Math.pow(ramp, SPREAD.cleanupPow) * shape.maxDist * SPREAD.cleanupReach + Math.max(0, (u - 0.97) / 0.03) * shape.maxDist
  // Blob detail is lazy while the drop is small and rich once it's big (page-space noise).
  const blobGain = 0.35 + 0.65 * smoothstep(0, 280, R)
  const tipWidth = 10 + R * 0.045

  for (let j = 0; j < SEGMENTS; j++) {
    const theta = (j / SEGMENTS) * TAU
    const lobes = sumHarmonics(shape.lobes, theta, t * 0.4)
    const blob = sumHarmonics(shape.blob, theta, t) * 2.6 * blobGain
    const reach = Math.min(Math.max(1 + A_LOBE * 1.6 * lobes + A_BLOB * 1.5 * blob, 1 - A_LOBE - A_BLOB), 1 + A_LOBE + A_BLOB)
    const base = R * reach
    let r = base

    // Tendrils: tapered spikes that flare into the blob and curl as they travel outward.
    for (const td of shape.tendrils) {
      let d = theta - (td.angle + td.curl * (R / shape.maxDist))
      d -= TAU * Math.round(d / TAU)
      const s = 1 - (Math.abs(d) * Math.max(base, 1)) / tipWidth
      if (s > 0) r = Math.max(r, base + TENDRIL_REACH * R * td.len * s * s)
    }
    out[j] = r + cleanup
  }
}

function polygon(shape: InkShape, radii: Float32Array): string {
  const pts: string[] = []
  for (let j = 0; j < SEGMENTS; j++) {
    const theta = (j / SEGMENTS) * TAU
    pts.push(`${(shape.cx + Math.cos(theta) * radii[j]).toFixed(1)}px ${(shape.cy + Math.sin(theta) * radii[j]).toFixed(1)}px`)
  }
  return `polygon(${pts.join(',')})`
}

/** Draws the glowing leading edge (and, for the fallback, the ink fill) at time u. */
function drawRim(ctx: CanvasRenderingContext2D, shape: InkShape, radii: Float32Array, u: number, to: Planet, fill: boolean) {
  const dpr = ctx.canvas.width / Math.max(window.innerWidth, 1)
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, window.innerWidth, window.innerHeight)

  ctx.beginPath()
  for (let j = 0; j < SEGMENTS; j++) {
    const theta = (j / SEGMENTS) * TAU
    const x = shape.cx + Math.cos(theta) * radii[j]
    const y = shape.cy + Math.sin(theta) * radii[j]
    if (j === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  }
  ctx.closePath()

  if (fill) {
    ctx.fillStyle = INK_FILL[to]
    ctx.fill()
  }

  const color = RIM_COLOR[to]
  // The rim is brightest while the drop is young and fades as it leaves the screen.
  const fade = 1 - smoothstep(0.78, 1, u)
  if (fade <= 0) return
  ctx.lineJoin = 'round'
  ctx.strokeStyle = color

  // Glow as stacked soft strokes. (A canvas shadowBlur on a full-screen path costs a
  // GPU blur pass every frame — and a shader compile on first use — which stuttered
  // the switch.)
  ctx.globalAlpha = 0.07 * fade
  ctx.lineWidth = 40
  ctx.stroke()

  ctx.globalAlpha = 0.16 * fade
  ctx.lineWidth = 22
  ctx.stroke()

  ctx.globalAlpha = 0.3 * fade
  ctx.lineWidth = 11
  ctx.stroke()

  ctx.globalAlpha = 0.55 * fade
  ctx.lineWidth = 6
  ctx.stroke()

  ctx.globalAlpha = 0.9 * fade
  ctx.lineWidth = 1.4
  ctx.strokeStyle = to === 'arrakis' ? '#FFC38F' : '#C7EEFF'
  ctx.stroke()

  // Speckles: droplets thrown just ahead of the frontier.
  ctx.fillStyle = color
  for (const sp of shape.specks) {
    if (u < sp.born) continue
    const theta = (sp.index / SEGMENTS) * TAU
    const r = radii[sp.index] + sp.ahead
    ctx.globalAlpha = fade * 0.85 * (1 - sp.ahead / 40) * smoothstep(sp.born, sp.born + 0.06, u)
    ctx.beginPath()
    ctx.arc(shape.cx + Math.cos(theta) * r, shape.cy + Math.sin(theta) * r, sp.size, 0, TAU)
    ctx.fill()
  }
  ctx.globalAlpha = 1
}

function sizeCanvas(canvas: HTMLCanvasElement) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  canvas.width = Math.round(window.innerWidth * dpr)
  canvas.height = Math.round(window.innerHeight * dpr)
}

let running = false

/**
 * Draws one throwaway frame of the rim on a tiny canvas, so the browser builds its
 * 2D-canvas GPU state at idle instead of on the first click.
 */
export function warmInkBleed(canvas: HTMLCanvasElement | null) {
  const ctx = canvas?.getContext('2d')
  if (!canvas || !ctx || running) return
  const shape = makeShape(8, 8)
  const radii = new Float32Array(SEGMENTS)
  canvas.width = canvas.height = 16
  frontier(shape, 0.5, radii)
  for (const to of ['caladan', 'arrakis'] as const) drawRim(ctx, shape, radii, 0.5, to, true)
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, canvas.width, canvas.height)
}

interface InkBleedOptions {
  /** Click point, viewport CSS px. */
  x: number
  y: number
  to: Planet
  /** Switches the live DOM/state to `to` synchronously (use flushSync for React state). */
  apply: () => void
  canvas: HTMLCanvasElement | null
}

/** Spreads the ink from (x, y) and switches planets underneath it. Ignored while one is running. */
export function playInkBleed({ x, y, to, apply, canvas }: InkBleedOptions) {
  if (running) return
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const ctx = canvas?.getContext('2d') ?? null
  if (reduced || !canvas || !ctx) {
    apply()
    return
  }

  running = true
  const shape = makeShape(x, y)
  const radii = new Float32Array(SEGMENTS)
  sizeCanvas(canvas)
  const root = document.documentElement

  if (typeof document.startViewTransition === 'function') {
    root.classList.add('ink-bleeding')
    const vt = document.startViewTransition(apply)
    let raf = 0
    vt.ready
      .then(() => {
        const keyframes: Keyframe[] = []
        for (let i = 0; i <= KEYFRAMES; i++) {
          const u = i / KEYFRAMES
          frontier(shape, u, radii)
          keyframes.push({ clipPath: polygon(shape, radii), offset: u })
        }
        const anim = root.animate(keyframes, {
          duration: INK_DURATION_MS,
          easing: 'linear',
          fill: 'both',
          pseudoElement: '::view-transition-new(root)',
        })
        const tick = () => {
          const u = Math.min(Number(anim.currentTime ?? 0) / INK_DURATION_MS, 1)
          frontier(shape, u, radii)
          drawRim(ctx, shape, radii, u, to, false)
          if (u < 1) raf = requestAnimationFrame(tick)
        }
        tick()
      })
      .catch(() => {
        // Transition skipped (e.g. tab hidden): the DOM update still ran.
      })
    vt.finished.finally(() => {
      cancelAnimationFrame(raf)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      root.classList.remove('ink-bleeding')
      running = false
    })
    return
  }

  // Fallback: the ink floods the screen in the destination color, the page switches
  // underneath once it's covered, then the ink lifts.
  const start = performance.now()
  canvas.style.transition = 'none'
  canvas.style.opacity = '1'
  const tick = (now: number) => {
    const u = Math.min((now - start) / INK_DURATION_MS, 1)
    frontier(shape, u, radii)
    drawRim(ctx, shape, radii, u, to, true)
    if (u < 1) {
      requestAnimationFrame(tick)
      return
    }
    apply()
    canvas.style.transition = 'opacity 0.35s ease-out'
    canvas.style.opacity = '0'
    window.setTimeout(() => {
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      canvas.style.transition = 'none'
      canvas.style.opacity = '1'
      running = false
    }, 380)
  }
  requestAnimationFrame(tick)
}
