import { Vector4 } from 'three'
import { breachDust } from './breach'
import { caladanMix } from './planet'

// GLSL for the sand crater the worm punches through the dunes at its two surface
// crossings. Shared by the terrain (displacement + shading) and the shedding grains
// (so they land on the crater, not the undisturbed dune). Needs snoise() in scope.

/** World-space breach points: (x, z, strength 0..1, unused). */
export const breachTerrainGLSL = /* glsl */ `
  uniform vec4 uWormEntry;
  uniform vec4 uWormExit;

  const float BREACH_PLANE = 0.6;

  // Disturbance masks for shading: x = churned sand, y = inner-crater occlusion.
  vec2 breachMask(vec2 xz, vec4 b) {
    if (b.z < 0.001) return vec2(0.0);
    float r = length(xz - b.xy);
    return b.z * vec2(1.0 - smoothstep(5.5, 15.0, r), 1.0 - smoothstep(2.5, 6.6, r));
  }

  // Applies one crater: the dunes collapse toward the worm's crossing level into a
  // bowl, ringed by a lumpy bulging rim and a wider swell of displaced sand.
  float breachApply(vec2 xz, float h, vec4 b) {
    float s = b.z;
    if (s < 0.001) return h;
    float r = length(xz - b.xy);
    if (r > 20.0) return h;
    float lump = snoise(xz * 0.33 + b.xy * 0.07) * 0.5 + snoise(xz * 0.85 - b.xy * 0.05) * 0.25;
    float bowl = -1.9 * (1.0 - smoothstep(0.0, 4.8, r));
    float rim = (2.2 + lump * 0.7) * exp(-pow((r - 6.4) / 2.4, 2.0));
    float local = BREACH_PLANE + bowl + rim + lump * 0.4 * smoothstep(3.0, 9.0, r);
    h = mix(h, local, s * (1.0 - smoothstep(8.0, 15.5, r)));
    h += s * (1.0 + lump * 0.6) * exp(-pow((r - 11.5) / 3.6, 2.0));
    return h;
  }

  float breachTerrain(vec2 xz, float h) {
    return breachApply(xz, breachApply(xz, h, uWormEntry), uWormExit);
  }

  vec2 breachDisturbance(vec2 xz) {
    return max(breachMask(xz, uWormEntry), breachMask(xz, uWormExit));
  }
`

/** Fresh uniforms for breachTerrainGLSL. */
export function breachTerrainUniforms() {
  return { uWormEntry: { value: new Vector4() }, uWormExit: { value: new Vector4() } }
}

/** Copies the live breach telemetry into a material's crater uniforms (call each frame). */
export function syncBreachUniforms(u: Record<string, { value: unknown }>) {
  const { entry, exit } = breachDust
  // On Caladan the craters sink beneath the sea with the worm.
  const k = 1 - caladanMix()
  ;(u.uWormEntry.value as Vector4).set(entry.x, entry.z, entry.strength * k, 0)
  ;(u.uWormExit.value as Vector4).set(exit.x, exit.z, exit.strength * k, 0)
}
