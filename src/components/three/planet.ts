// Shared Caladan morph state for every shader in the scene. PlanetDriver writes these
// once per frame; each material copies them into its own uniforms with
// syncPlanetUniforms() in its useFrame (R3F/three hand materials their own copies, so
// sharing the uniform objects by reference is not reliable).

import { Vector3 } from 'three'

export const planetUniforms = {
  /** 0 = Arrakis (the original look, untouched), 1 = Caladan storm ocean. */
  uCaladanMix: { value: 0 },
  /** Distant cloud-lightning flash intensity (0..1, Caladan only). */
  uLightning: { value: 0 },
  /** Direction of the current flash in the sky. */
  uFlashDir: { value: new Vector3(0.5, 0.08, -1).normalize() },
  /** Seconds, for the ocean swell and drifting storm clouds. */
  uPlanetTime: { value: 0 },
}

/** Adds (fresh copies of) the planet uniforms to a material's uniform set. */
export function withPlanet<T extends object>(uniforms: T): T & typeof planetUniforms {
  return Object.assign(uniforms, {
    uCaladanMix: { value: planetUniforms.uCaladanMix.value },
    uLightning: { value: 0 },
    uFlashDir: { value: planetUniforms.uFlashDir.value.clone() },
    uPlanetTime: { value: 0 },
  })
}

/** Copies the live planet state into a material's uniforms (call every frame). */
export function syncPlanetUniforms(u: Record<string, { value: unknown }>) {
  if (!u.uCaladanMix) return
  u.uCaladanMix.value = planetUniforms.uCaladanMix.value
  u.uLightning.value = planetUniforms.uLightning.value
  u.uPlanetTime.value = planetUniforms.uPlanetTime.value
  ;(u.uFlashDir.value as Vector3).copy(planetUniforms.uFlashDir.value)
}

/** Current eased mix, for JS-side effects (lights, worm submersion, emitters). */
export const caladanMix = () => planetUniforms.uCaladanMix.value

/** Moon as it appears in the Caladan sky: upper right of the default view. */
export const MOON_DIR = new Vector3(0.42, 0.24, -1).normalize()
