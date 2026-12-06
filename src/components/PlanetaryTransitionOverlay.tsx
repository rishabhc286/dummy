import { useEffect, useRef, type Ref } from 'react'
import { warmInkBleed } from '../lib/inkBleed'

/**
 * Full-screen canvas for the ink-bleed planet transition (see lib/inkBleed.ts): the
 * glowing leading edge and speckles are drawn here. It carries its own
 * view-transition-name (`.ink-rim`), so it stays live above the page snapshots.
 * Once the page is idle it draws one throwaway frame so the first switch is smooth.
 */
export function PlanetaryTransitionOverlay({ ref }: { ref: Ref<HTMLCanvasElement> }) {
  const own = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const warm = () => warmInkBleed(own.current)
    // Safari has no requestIdleCallback.
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(warm, { timeout: 4000 })
      return () => window.cancelIdleCallback(id)
    }
    const id = globalThis.setTimeout(warm, 2000)
    return () => globalThis.clearTimeout(id)
  }, [])

  const setRefs = (el: HTMLCanvasElement | null) => {
    own.current = el
    if (typeof ref === 'function') ref(el)
    else if (ref) ref.current = el
  }

  return <canvas ref={setRefs} aria-hidden className="ink-rim pointer-events-none fixed inset-0 z-[90] h-full w-full" />
}
