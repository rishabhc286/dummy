// Scroll-driven camera journey over the dunes.
// GSAP ScrollTrigger scrubs `journey.progress` (0 → 1 over the whole page) with
// inertia; the 3D scene reads it every frame — no React state involved.

import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { Vector3 } from 'three'

gsap.registerPlugin(ScrollTrigger)

/** Camera z at the top of the page. */
export const START_Z = 22
/** World units travelled forward between top and bottom of the page. */
export const TRAVEL = 250

export const journey = {
  /** Smoothed scroll progress, 0..1 */
  progress: 0,
}

export function bindJourney(): () => void {
  const tween = gsap.to(journey, {
    progress: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: document.documentElement,
      start: 'top top',
      end: 'bottom bottom',
      scrub: 1.4,
    },
  })

  // Page height changes (FAQ accordion, fonts, reveals) -> re-measure, debounced.
  let timer = 0
  const ro = new ResizeObserver(() => {
    window.clearTimeout(timer)
    timer = window.setTimeout(() => ScrollTrigger.refresh(), 200)
  })
  ro.observe(document.body)

  return () => {
    window.clearTimeout(timer)
    ro.disconnect()
    tween.scrollTrigger?.kill()
    tween.kill()
  }
}

/**
 * Portrait screens see a much narrower slice of the world. This factor (0.5..1)
 * pulls side-placed centerpieces toward the center so they stay in frame.
 */
export function lateralFactor(aspect: number): number {
  return Math.min(1, Math.max(0.5, aspect * 1.2))
}

/** Vertical FOV: 55° on landscape, widening up to 75° on tall portrait screens. */
export function fovFor(aspect: number): number {
  if (aspect >= 1) return 55
  return 55 + Math.min(1, (1 - aspect) / 0.55) * 20
}

const TURNS = 2.2

/** Camera position along the path at progress p (no allocations). */
export function cameraPosition(p: number, out: Vector3): Vector3 {
  return out.set(
    Math.sin(p * Math.PI * TURNS) * 7,
    6.5 + Math.sin(p * Math.PI) * 2.5,
    START_Z - p * TRAVEL,
  )
}

/** Point the camera looks at, leading it along the path. */
export function cameraTarget(p: number, out: Vector3): Vector3 {
  const lead = Math.min(p + 0.12, 1.12)
  return out.set(
    Math.sin(lead * Math.PI * TURNS) * 5,
    3.2 - Math.sin(p * Math.PI) * 0.8,
    START_Z - p * TRAVEL - 48,
  )
}

/** Bank angle — rolls into the S-curve turns. */
export function cameraRoll(p: number): number {
  return -Math.cos(p * Math.PI * TURNS) * 0.045
}
