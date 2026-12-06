import { createContext, useContext } from 'react'
import type { Planet } from '../lib/planet'

export interface PlanetThemeValue {
  planet: Planet
  /** Switches to the other planet; the ink bleeds out from `origin` (viewport px). */
  switchPlanet: (origin?: { x: number; y: number }) => void
}

export const PlanetThemeContext = createContext<PlanetThemeValue>({
  planet: 'arrakis',
  switchPlanet: () => {},
})

export const usePlanetTheme = () => useContext(PlanetThemeContext)
