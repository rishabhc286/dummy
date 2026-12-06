// React-free + three-free planet state, shared by the UI (theme context) and the 3D
// scene (which eases its uCaladanMix uniform toward `target` every frame).

export type Planet = 'arrakis' | 'caladan'

const STORAGE_KEY = 'arrakis-hack:planet'

export function readStoredPlanet(): Planet {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'caladan' ? 'caladan' : 'arrakis'
  } catch {
    return 'arrakis'
  }
}

export function storePlanet(planet: Planet) {
  try {
    localStorage.setItem(STORAGE_KEY, planet)
  } catch {
    // Private mode / storage disabled: the choice just isn't remembered.
  }
}

/** 0 = Arrakis, 1 = Caladan. The scene reads this; it never writes it. */
export const planetState = { target: readStoredPlanet() === 'caladan' ? 1 : 0 }

/** Applies a planet to the live DOM (CSS palette) and the 3D target, synchronously. */
export function applyPlanet(planet: Planet) {
  document.documentElement.dataset.planet = planet
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', planet === 'caladan' ? '#050C14' : '#0D0907')
  planetState.target = planet === 'caladan' ? 1 : 0
}
