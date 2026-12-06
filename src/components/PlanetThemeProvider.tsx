import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { PlanetThemeContext } from '../context/planetTheme'
import { playInkBleed } from '../lib/inkBleed'
import { applyPlanet, readStoredPlanet, storePlanet, type Planet } from '../lib/planet'
import { PlanetaryTransitionOverlay } from './PlanetaryTransitionOverlay'

/** Owns the planet (Arrakis // Day vs Caladan // Night) and the ink-bleed switch. */
export function PlanetThemeProvider({ children }: { children: ReactNode }) {
  const [planet, setPlanet] = useState<Planet>(readStoredPlanet)
  const current = useRef(planet)
  const canvas = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    applyPlanet(current.current)
  }, [])

  const switchPlanet = useCallback((origin?: { x: number; y: number }) => {
    const to: Planet = current.current === 'arrakis' ? 'caladan' : 'arrakis'
    const x = origin?.x ?? window.innerWidth / 2
    const y = origin?.y ?? window.innerHeight / 2
    playInkBleed({
      x,
      y,
      to,
      canvas: canvas.current,
      // Runs inside the view transition's update callback: DOM palette, 3D target and
      // React state all flip in the same task, underneath the spreading ink.
      apply: () => {
        current.current = to
        applyPlanet(to)
        storePlanet(to)
        flushSync(() => setPlanet(to))
      },
    })
  }, [])

  const value = useMemo(() => ({ planet, switchPlanet }), [planet, switchPlanet])

  return (
    <PlanetThemeContext value={value}>
      {children}
      <PlanetaryTransitionOverlay ref={canvas} />
    </PlanetThemeContext>
  )
}
