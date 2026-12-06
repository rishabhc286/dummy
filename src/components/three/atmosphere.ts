// Shared look of the desert: palette, sun, fog, the dune height field and the sky
// gradient. Terrain, sky dome and dust all use these same functions, which is what
// makes the horizon seamless: distant sand fades into exactly the sky color behind it.

import { Color, Vector3 } from 'three'
import { withPlanet } from './planet'

export const PALETTE = {
  /** Fog + sky color at the horizon line (FogExp2 color). */
  fog: '#7A3E1A',
  /** Bright dusty band just above the horizon. */
  horizon: '#D97832',
  /** Smoky umber zenith. */
  zenith: '#140B07',
  sun: '#FF8A3D',
  sandLit: '#E5A967',
  sandShadow: '#140B06',
  dust: '#D9A06A',
} as const

export const FOG_DENSITY = 0.0095

/** Sun as it appears in the sky: low on the horizon, slightly left. */
export const SKY_SUN_DIR = new Vector3(-0.35, 0.045, -1).normalize()
/** Key light used to shade the dunes (a touch higher, so the relief reads). */
export const SAND_SUN_DIR = new Vector3(-0.5, 0.3, -0.8).normalize()

/**
 * Uniforms consumed by `skyGLSL`. Each material gets its own copies; keep the Caladan
 * ones live with syncPlanetUniforms() in the material's useFrame.
 */
export function skyUniforms() {
  return withPlanet({
    uFogColor: { value: new Color(PALETTE.fog) },
    uHorizon: { value: new Color(PALETTE.horizon) },
    uZenith: { value: new Color(PALETTE.zenith) },
    uSunColor: { value: new Color(PALETTE.sun) },
    uSkySunDir: { value: SKY_SUN_DIR.clone() },
  })
}

/**
 * vec3 skyColor(vec3 dir) — the atmosphere seen along a direction. With uCaladanMix = 0
 * it returns exactly the Arrakis sky; toward 1 it blends into caladanSky(): an overcast
 * storm-indigo night with a pale silver moon and distant cloud lightning.
 */
export const skyGLSL = /* glsl */ `
  uniform vec3 uFogColor;
  uniform vec3 uHorizon;
  uniform vec3 uZenith;
  uniform vec3 uSunColor;
  uniform vec3 uSkySunDir;
  uniform float uCaladanMix;
  uniform float uLightning;
  uniform vec3 uFlashDir;
  uniform float uPlanetTime;

  vec3 arrakisSky(vec3 d) {
    d = normalize(d);
    float e = d.y;
    // Fog color exactly at the horizon -> bright dusty amber band -> smoky zenith.
    vec3 col = mix(uFogColor, uHorizon, smoothstep(0.0, 0.09, e));
    col = mix(col, uZenith, pow(smoothstep(0.03, 0.5, e), 0.55));

    vec3 sd = normalize(uSkySunDir);
    // Dust scatters light along the whole horizon toward the sun's azimuth.
    vec2 az = normalize(d.xz + vec2(1e-5));
    float toward = max(dot(az, normalize(sd.xz)), 0.0);
    float nearHorizon = 1.0 - smoothstep(0.0, 0.32, abs(e));
    col += uHorizon * 0.3 * pow(toward, 5.0) * nearHorizon;

    // Large diffused sun glow, a softer halo, and a hazy disc.
    float s = max(dot(d, sd), 0.0);
    col += uSunColor * (pow(s, 8.0) * 0.12 + pow(s, 40.0) * 0.38 + pow(s, 700.0) * 1.1);
    return col;
  }

  // --- Caladan // Night -----------------------------------------------------------
  float skyHash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }
  float skyNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(skyHash(i), skyHash(i + vec2(1.0, 0.0)), u.x),
               mix(skyHash(i + vec2(0.0, 1.0)), skyHash(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  float skyFbm(vec2 p) {
    float s = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      s += a * skyNoise(p);
      p = p * 2.03 + vec2(1.7, 9.2);
      a *= 0.5;
    }
    return s;
  }

  const vec3 CAL_FOG = vec3(0.047, 0.094, 0.141);      // #0C1824, horizon = fog
  const vec3 CAL_BAND = vec3(0.075, 0.125, 0.172);     // faint moonlit band
  const vec3 CAL_ZENITH = vec3(0.0196, 0.047, 0.078);  // #050C14 storm indigo
  const vec3 CAL_MOON = vec3(0.80, 0.86, 0.93);        // pale silver

  vec3 caladanSky(vec3 d) {
    d = normalize(d);
    float e = d.y;
    vec3 col = mix(CAL_FOG, CAL_BAND, smoothstep(0.0, 0.1, e));
    col = mix(col, CAL_ZENITH, pow(smoothstep(0.04, 0.6, e), 0.6));

    // Overcast storm deck, drifting slowly.
    vec2 cp = d.xz / (max(e, 0.0) + 0.14) * 1.3 + vec2(uPlanetTime * 0.014, uPlanetTime * 0.005);
    float c = skyFbm(cp);
    float cover = smoothstep(0.36, 0.74, c) * smoothstep(-0.02, 0.1, e);

    // Moon: a wide silver glow, and a disc that dims as clouds cross it.
    vec3 md = normalize(vec3(0.42, 0.24, -1.0));
    float m = max(dot(d, md), 0.0);
    col += CAL_MOON * (pow(m, 10.0) * 0.07 + pow(m, 80.0) * 0.2);
    col += CAL_MOON * smoothstep(0.99935, 0.99955, m) * 0.95 * (1.0 - cover * 0.85);

    // Clouds: dark slate undersides, silver-lined near the moon.
    vec3 cloud = mix(vec3(0.03, 0.055, 0.08), vec3(0.1, 0.15, 0.2), smoothstep(0.5, 0.9, c));
    cloud += CAL_MOON * pow(m, 6.0) * 0.28 * smoothstep(0.45, 0.7, c);
    col = mix(col, cloud, cover * 0.85);

    // Distant lightning: lights the cloud deck around the strike, a whisper elsewhere.
    float f = max(dot(d, normalize(uFlashDir)), 0.0);
    col += vec3(0.55, 0.66, 0.86) * uLightning * (pow(f, 6.0) * 0.65 * (0.35 + cover) + 0.04) * smoothstep(-0.1, 0.08, e);
    return col;
  }

  vec3 skyColor(vec3 d) {
    vec3 a = arrakisSky(d);
    if (uCaladanMix <= 0.0) return a;
    return mix(a, caladanSky(d), uCaladanMix);
  }
`

/**
 * float duneHeight(vec2 worldXZ) — ridged multifractal dune field.
 * Requires snoise(). Mean height ≈ 1.8, crests up to ≈ 5.5: matched to the previous
 * terrain so the worm (breach plane y = 0.6) still erupts from under the sand.
 */
export const duneHeightGLSL = /* glsl */ `
  float ridgedMF(vec2 p) {
    float sum = 0.0;
    float amp = 0.55;
    float freq = 1.0;
    float weight = 1.0;
    for (int i = 0; i < 3; i++) {
      float n = 1.0 - abs(snoise(p * freq));
      n = pow(n, 1.8);            // razor-sharp crests
      n *= weight;                // multifractal: detail clusters on the ridges
      weight = clamp(n * 1.6, 0.0, 1.0);
      sum += n * amp;
      freq *= 2.1;
      amp *= 0.45;
    }
    return sum;
  }

  float duneHeight(vec2 p) {
    vec2 q = p * 0.017;
    // Domain warp: crests meander like real wind-carved dunes.
    q += 0.6 * vec2(snoise(q * 0.45 + 3.1), snoise(q * 0.45 - 1.7));
    float swell = snoise(q * 0.3) * 0.5 + 0.5;
    // Stretch across the wind so crests run in long transverse lines.
    float r = ridgedMF(vec2(q.x * 0.7, q.y * 1.6));
    return r * (2.4 + swell * 2.6) + swell * 1.0;
  }
`
