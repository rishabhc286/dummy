import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import { Color, Mesh, ShaderMaterial, UniformsLib, UniformsUtils, Vector4 } from 'three'
import { duneHeightGLSL, PALETTE, SAND_SUN_DIR, skyGLSL, skyUniforms } from './atmosphere'
import { breachTerrainGLSL, breachTerrainUniforms, syncBreachUniforms } from './breachTerrain'
import { MONOLITH_MOUNDS } from './monolithLayout'
import { simplexNoise2D } from './noise.glsl'
import { syncPlanetUniforms, withPlanet } from './planet'

const MOUND_COUNT = MONOLITH_MOUNDS.length

const vertexShader = /* glsl */ `
  #include <common>
  #include <fog_pars_vertex>
  ${simplexNoise2D}
  ${duneHeightGLSL}
  ${breachTerrainGLSL}

  uniform vec4 uMounds[${MOUND_COUNT}];
  uniform float uCaladanMix;
  uniform float uPlanetTime;

  varying vec3 vWorld;
  varying vec3 vNormalW;
  varying float vHeight;

  // Dunes + sand drifts banked against the monolith bases.
  float terrainHeight(vec2 xz) {
    float h = duneHeight(xz);
    for (int i = 0; i < ${MOUND_COUNT}; i++) {
      vec4 m = uMounds[i];
      vec2 d = xz - m.xy;
      h += m.w * exp(-dot(d, d) / (m.z * m.z));
    }
    // Live craters where the worm breaks the surface.
    return breachTerrain(xz, h);
  }

  // Caladan: rolling storm swells (sharpened crests) with wave groups. Mean ≈ 1.05.
  float oceanHeight(vec2 p) {
    float t = uPlanetTime;
    float w1 = dot(p, vec2(0.243, 0.970)) * 0.16 + t * 0.9;
    float w2 = dot(p, vec2(-0.6, 0.8)) * 0.23 + t * 1.1;
    float w3 = dot(p, vec2(0.914, 0.406)) * 0.37 + t * 1.5;
    float h = 1.05;
    h += 0.8 * (pow(sin(w1) * 0.5 + 0.5, 2.2) - 0.35);
    h += 0.42 * (pow(sin(w2) * 0.5 + 0.5, 2.0) - 0.35);
    h += 0.2 * sin(w3);
    h += snoise(p * 0.045 + vec2(t * 0.05, -t * 0.08)) * 0.55;
    return h;
  }

  // The sand morphs into the sea as uCaladanMix goes 0 → 1 (exactly the dunes at 0).
  float surfaceHeight(vec2 xz) {
    float h = terrainHeight(xz);
    if (uCaladanMix <= 0.0) return h;
    return mix(h, oceanHeight(xz), uCaladanMix);
  }

  void main() {
    // PlaneGeometry lies in XY; the mesh is rotated -PI/2 about X, so local (x, y)
    // maps to world XZ and local z is world up. Heights come from world XZ, so the
    // mesh can follow the camera while the dune field itself stays put.
    vec3 p = position;
    vec2 xz = (modelMatrix * vec4(p.x, p.y, 0.0, 1.0)).xz;

    float h = surfaceHeight(xz);
    p.z = h;

    float e = 1.5;
    float hL = surfaceHeight(xz - vec2(e, 0.0));
    float hR = surfaceHeight(xz + vec2(e, 0.0));
    float hB = surfaceHeight(xz - vec2(0.0, e));
    float hF = surfaceHeight(xz + vec2(0.0, e));
    vNormalW = normalize(vec3(hL - hR, 2.0 * e, hB - hF));

    vec4 world = modelMatrix * vec4(p, 1.0);
    vWorld = world.xyz;
    vHeight = h;

    vec4 mvPosition = viewMatrix * world;
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`

const fragmentShader = /* glsl */ `
  #include <common>
  #include <fog_pars_fragment>
  ${simplexNoise2D}
  ${skyGLSL}
  ${breachTerrainGLSL}

  uniform vec3 uSandLit;
  uniform vec3 uSandShadow;
  uniform vec3 uSunDir;
  uniform float uTime;

  varying vec3 vWorld;
  varying vec3 vNormalW;
  varying float vHeight;

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }
  vec2 hash22(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.xx + p3.yz) * p3.zy);
  }

  // Wind ripple layer: asymmetric profile (gentle stoss side, steep lee side).
  // Returns the slope (d height / d phase) scaled by amplitude * frequency,
  // already faded out where the ripples would alias.
  vec2 rippleGrad(vec2 p, vec2 wind, float freq, float amp, float warp) {
    float phase = dot(p, wind) * freq + warp;
    float g = phase + 0.6 * sin(phase);
    float slope = cos(g) * (1.0 + 0.6 * cos(phase));
    float aa = 1.0 - smoothstep(0.7, 2.2, fwidth(phase));
    return wind * slope * amp * freq * aa;
  }

  void main() {
    vec3 N = normalize(vNormalW);
    vec3 sun = normalize(uSunDir);
    vec3 V = normalize(cameraPosition - vWorld);
    vec2 p = vWorld.xz;
    vec3 col = vec3(0.0);

    if (uCaladanMix < 1.0) {
    // --- Micro-bump normals: fine wind-blown ripples across the slopes ------------
    // Wind blows roughly along the view axis, so ripple crests run horizontally
    // across the slopes as seen from the camera.
    vec2 wind = normalize(vec2(0.28, 1.0));
    float warpA = snoise(p * 0.08) * 4.0 + snoise(p * 0.31 + uTime * 0.02) * 0.9;
    float warpB = snoise(p * 0.05 - 7.3) * 5.0;
    vec2 grad = rippleGrad(p - wind * uTime * 0.12, wind, 13.0, 0.006, warpA)
              + rippleGrad(p, wind, 3.6, 0.022, warpB);
    // Ripples live on the gentler slopes, not on crests or steep slip faces.
    // Churned sand around a worm breach has no wind ripples left.
    vec2 breach = breachDisturbance(p);
    float rippleMask = smoothstep(0.62, 0.9, N.y) * (1.0 - breach.x);
    vec3 n = normalize(N + vec3(-grad.x, 0.0, -grad.y) * rippleMask);

    // --- Sunlight: crisp terminator between golden sand and dark umber ------------
    // The light/shadow terminator comes from the dune shape alone (crisp, clean);
    // ripples only modulate brightness inside the lit area.
    float lit = smoothstep(-0.03, 0.2, dot(N, sun));
    float diff = clamp(dot(n, sun), 0.0, 1.0);

    // Large-scale albedo variation so the field isn't uniform.
    float tint = snoise(p * 0.015) * 0.5 + 0.5;
    vec3 sandLit = mix(uSandLit, uSandLit * vec3(1.03, 0.9, 0.8), tint * 0.6);

    vec3 shadowCol = uSandShadow + uHorizon * 0.05 * N.y; // dim sky bounce
    vec3 litCol = sandLit * (0.5 + 0.55 * diff);
    col = mix(shadowCol, litCol, lit);

    // Back-lit crests: forward-scattering sheen toward the low sun.
    float rim = pow(1.0 - max(dot(n, V), 0.0), 4.0) * pow(max(dot(-V, sun), 0.0), 2.0);
    col += uSunColor * rim * 0.35 * lit;

    // --- Sand grains: per-grain albedo + crystalline glints ------------------------
    vec2 gp = p * 32.0;
    vec2 cell = floor(gp);
    float grainAA = 1.0 - smoothstep(0.35, 1.1, max(fwidth(gp.x), fwidth(gp.y)));
    float grain = hash12(cell);
    col *= mix(1.0, 0.9 + 0.2 * grain, grainAA);

    vec2 tilt = (hash22(cell + 17.0) - 0.5) * 0.9;
    vec3 facet = normalize(n + vec3(tilt.x, 0.0, tilt.y));
    vec3 hv = normalize(sun + V);
    // Round, sub-cell glints (not whole cells) so they read as grains, not pixels.
    vec2 jitter = hash22(cell + 5.1) - 0.5;
    float speck = 1.0 - smoothstep(0.08, 0.22, length(fract(gp) - 0.5 - jitter * 0.5));
    float glint = pow(max(dot(facet, hv), 0.0), 350.0) * step(0.94, hash12(cell + 3.7)) * speck;
    col += vec3(1.0, 0.9, 0.72) * glint * 2.2 * lit * grainAA;

    // --- Worm breach: churned, clumpy sand and a deep occluded throat ---------------
    if (breach.x > 0.0) {
      float clumps = snoise(p * 1.6) * 0.6 + snoise(p * 4.7 + 3.0) * 0.3 + (hash12(floor(p * 9.0)) - 0.5) * 0.25;
      col *= 1.0 + clumps * 0.32 * breach.x;
      // Freshly turned sand is darker and cooler than the sun-baked surface.
      col = mix(col, col * vec3(0.78, 0.7, 0.62), breach.x * 0.55);
      // Ambient occlusion down the throat: the worm's body emerges from shadow.
      col *= mix(1.0, 0.12, pow(breach.y, 1.4));
    }
    }

    // --- Caladan: stormy dark-slate ocean -------------------------------------------
    if (uCaladanMix > 0.0) {
      float t = uPlanetTime;
      // Wind-whipped chop: a noise normal on top of the swell normal.
      vec2 q = p * 0.42 + vec2(t * 0.35, -t * 0.6);
      float c0 = snoise(q) + 0.5 * snoise(q * 2.3 + 4.1);
      vec2 qx = q + vec2(0.08, 0.0);
      vec2 qz = q + vec2(0.0, 0.08);
      float cx = snoise(qx) + 0.5 * snoise(qx * 2.3 + 4.1);
      float cz = snoise(qz) + 0.5 * snoise(qz * 2.3 + 4.1);
      vec2 cg = vec2(cx - c0, cz - c0) / 0.08 * 0.42;
      float chopAA = 1.0 - smoothstep(0.5, 2.0, length(fwidth(q)));
      vec3 wn = normalize(N + vec3(-cg.x, 0.0, -cg.y) * 0.2 * chopAA);

      vec3 md = normalize(vec3(0.42, 0.24, -1.0));
      float fres = 0.02 + 0.98 * pow(1.0 - max(dot(wn, V), 0.0), 5.0);
      vec3 R = reflect(-V, wn);
      R.y = abs(R.y);
      vec3 refl = caladanSky(R);

      // Deep swells (#07141F) lifting to moonlit crests (#1B4460), lit through when backlit.
      float crest = smoothstep(0.9, 2.4, vHeight);
      float sss = pow(max(dot(-V, md), 0.0), 2.0) * crest;
      vec3 water = mix(vec3(0.027, 0.078, 0.122), vec3(0.106, 0.267, 0.376), crest * 0.55 + sss * 0.5);
      water *= 0.55 + 0.45 * max(dot(wn, normalize(vec3(md.x, 0.6, md.z))), 0.0);
      vec3 ocean = mix(water, refl, fres);

      // Moon glitter path.
      float rm = max(dot(R, md), 0.0);
      ocean += vec3(0.8, 0.86, 0.93) * (pow(rm, 900.0) * 2.5 + pow(rm, 60.0) * 0.12) * chopAA;

      // Sea foam: streaks whipped off the crests.
      float foamN = snoise(p * vec2(0.9, 2.6) + vec2(t * 0.6, -t * 1.1)) * 0.5 + 0.5;
      float foam = smoothstep(1.7, 2.6, vHeight + (foamN - 0.5) * 1.2 + c0 * 0.25) * smoothstep(0.35, 0.75, foamN);
      ocean = mix(ocean, vec3(0.62, 0.72, 0.78), foam * 0.55);

      // Lightning briefly lights the sea.
      ocean += vec3(0.5, 0.6, 0.78) * uLightning * (0.05 + fres * 0.5);

      col = mix(col, ocean, uCaladanMix);
    }

    // Drifting cloud shadows: slow, soft-edged patches sweep across the dunes.
    vec2 cp = p * 0.0065 + vec2(uTime * 0.006, uTime * 0.0025);
    float cloud = snoise(cp) * 0.65 + snoise(cp * 2.3 + 7.1) * 0.35;
    col *= mix(1.0, 0.52, smoothstep(0.1, 0.55, cloud));

    // Cinematic grade: the near foreground falls off into shade so the eye goes to
    // the horizon (and text can sit on it); mid-distance keeps its full light.
    float near = length(vWorld.xz - cameraPosition.xz);
    col *= mix(0.42, 0.86, smoothstep(6.0, 60.0, near));

    // --- Haze: fade into the sky color along this view direction -------------------
    #ifdef USE_FOG
      float fogF = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
      vec3 dir = vWorld - cameraPosition;
      dir.y = max(dir.y, 0.0);
      col = mix(col, skyColor(dir), fogF);
    #endif

    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`

/** Large enough that the back edge always sits deep inside the haze. */
const SIZE = 600
/** How far ahead of the camera the plane's center sits. */
const AHEAD = 140

interface DunesProps {
  segments: number
}

export function Dunes({ segments }: DunesProps) {
  const material = useRef<ShaderMaterial>(null)
  const mesh = useRef<Mesh>(null)
  const step = SIZE / segments

  const uniforms = useMemo(
    () =>
      withPlanet(UniformsUtils.merge([
        UniformsLib.fog,
        skyUniforms(),
        {
          uTime: { value: 0 },
          uSandLit: { value: new Color(PALETTE.sandLit) },
          uSandShadow: { value: new Color(PALETTE.sandShadow) },
          uSunDir: { value: SAND_SUN_DIR.clone() },
          uMounds: { value: MONOLITH_MOUNDS.map((m) => new Vector4(...m)) },
          ...breachTerrainUniforms(),
        },
      ])),
    [],
  )

  useFrame(({ camera }, delta) => {
    if (material.current) {
      material.current.uniforms.uTime.value += Math.min(delta, 0.1)
      syncBreachUniforms(material.current.uniforms)
      syncPlanetUniforms(material.current.uniforms)
    }
    // Follow the camera, snapped to the vertex grid so the surface never "swims".
    if (mesh.current) {
      mesh.current.position.x = Math.round(camera.position.x / step) * step
      mesh.current.position.z = Math.round((camera.position.z - AHEAD) / step) * step
    }
  })

  return (
    <mesh ref={mesh} rotation-x={-Math.PI / 2} position={[0, 0, -AHEAD]} frustumCulled={false}>
      <planeGeometry args={[SIZE, SIZE, segments, segments]} />
      <shaderMaterial
        ref={material}
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
        uniforms={uniforms}
        fog
      />
    </mesh>
  )
}
