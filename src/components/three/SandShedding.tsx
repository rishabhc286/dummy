import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { BufferAttribute, BufferGeometry, Color, ShaderMaterial, UniformsLib, UniformsUtils, Vector3 } from 'three'
import { duneHeightGLSL, skyGLSL, skyUniforms } from './atmosphere'
import { ARC_RADIUS, ARC_SPEED, arcPoint, breachSpine, spineToWorld } from './breach'
import { breachTerrainGLSL, breachTerrainUniforms, syncBreachUniforms } from './breachTerrain'
import { simplexNoise2D } from './noise.glsl'
import { caladanMix, syncPlanetUniforms, withPlanet } from './planet'

/**
 * Golden sand pouring off the worm's raised middle segments: grains are simulated on
 * the CPU (spawned along the live spine, falling under gravity); the shader finds the
 * ground (dunes + breach craters) and turns each landed grain into a fading puff of mist.
 */

const GRAVITY = 14
/** Body radius near the head; tapers toward the tail. */
const BODY_RADIUS = 3.2
const DEAD_Y = -1000
/** Distinct pour points along the raised body. */
const POUR_SPOTS = 9

const vertexShader = /* glsl */ `
  #include <common>
  #include <fog_pars_vertex>
  ${simplexNoise2D}
  ${duneHeightGLSL}
  ${breachTerrainGLSL}

  uniform float uPixelScale;
  attribute float aSeed;

  varying float vAlpha;
  varying float vMist;
  varying float vSeed;
  varying vec3 vWorld;

  void main() {
    vec3 p = position;
    float ground = breachTerrain(p.xz, duneHeight(p.xz));
    // Below the surface → the grain has landed: it becomes a low, spreading puff.
    float depth = ground - p.y;
    vMist = smoothstep(0.0, 1.0, depth);
    float mistT = clamp(depth / 9.0, 0.0, 1.0);
    if (depth > 0.0) p.y = ground + 0.2 + mistT * 1.6;

    vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float worldSize = mix(0.2 + aSeed * 0.18, 1.8 + mistT * 4.0, vMist);
    gl_PointSize = max(worldSize * uPixelScale / -mvPosition.z, 1.2);

    vAlpha = position.y < -500.0 ? 0.0 : mix(0.9, 0.45 * (1.0 - mistT), vMist);
    vSeed = aSeed;
    vWorld = p;
    #include <fog_vertex>
  }
`

const fragmentShader = /* glsl */ `
  #include <common>
  #include <fog_pars_fragment>
  ${skyGLSL}

  uniform vec3 uGrain;
  uniform vec3 uMistCol;

  varying float vAlpha;
  varying float vMist;
  varying float vSeed;
  varying vec3 vWorld;

  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    // Grains: tight bright dots. Mist: very soft blobs.
    float a = mix(1.0 - smoothstep(0.35, 1.0, d), pow(1.0 - smoothstep(0.0, 1.0, d), 1.6), vMist) * vAlpha;
    if (a < 0.01) discard;

    vec3 col = mix(uGrain * (0.85 + vSeed * 0.4), uMistCol, vMist);
    // Grains sparkle when backlit by the sun.
    vec3 viewDir = normalize(vWorld - cameraPosition);
    col *= 0.85 + 0.9 * pow(max(dot(viewDir, normalize(uSkySunDir)), 0.0), 6.0) * (1.0 - vMist);

    #ifdef USE_FOG
      float fogF = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
      vec3 dir = vWorld - cameraPosition;
      dir.y = max(dir.y, 0.0);
      col = mix(col, skyColor(dir), fogF);
    #endif

    gl_FragColor = vec4(col, a * (1.0 - vMist * 0.35));
    #include <colorspace_fragment>
  }
`

/** Point cloud whose position buffer doubles as the simulation state. */
function buildGeometry(count: number): BufferGeometry {
  const pos = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) pos[i * 3 + 1] = DEAD_Y
  const seeds = new Float32Array(count)
  for (let i = 0; i < count; i++) seeds[i] = Math.random()
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(pos, 3))
  geometry.setAttribute('aSeed', new BufferAttribute(seeds, 1))
  return geometry
}

interface SandSheddingProps {
  /** Particle pool size. */
  count: number
  /** Grains emitted per second while the worm is up. */
  rate: number
}

export function SandShedding({ count, rate }: SandSheddingProps) {
  const material = useRef<ShaderMaterial>(null)
  const geometry = useMemo(() => buildGeometry(count), [count])
  useEffect(() => () => geometry.dispose(), [geometry])
  const size = useThree((s) => s.size)

  const uniforms = useMemo(
    () =>
      withPlanet({
      ...UniformsUtils.merge([UniformsLib.fog, skyUniforms()]),
      ...breachTerrainUniforms(),
      uPixelScale: { value: 500 },
      uGrain: { value: new Color('#E3B46A') },
      uMistCol: { value: new Color('#C88349') },
    }),
    [],
  )

  const scratch = useRef({ local: new Vector3(), ahead: new Vector3(), world: new Vector3(), worldAhead: new Vector3(), carry: 0, next: 0, vel: new Float32Array(0), age: new Float32Array(0) })

  useFrame(({ camera }, rawDelta) => {
    const m = material.current
    if (!m) return
    const delta = Math.min(rawDelta, 0.05)
    syncBreachUniforms(m.uniforms)
    syncPlanetUniforms(m.uniforms)
    // Pixels per world unit at distance 1 for the current projection.
    const fovY = ((camera as { fov?: number }).fov ?? 55) * (Math.PI / 180)
    m.uniforms.uPixelScale.value = size.height / (2 * Math.tan(fovY / 2))

    const s = scratch.current
    const posAttr = geometry.getAttribute('position') as BufferAttribute
    const pos = posAttr.array as Float32Array
    if (s.vel.length !== count * 3) {
      s.vel = new Float32Array(count * 3)
      s.age = new Float32Array(count)
      s.next = 0
    }
    const { vel, age } = s

    // --- Emit along the raised middle of the body ---------------------------------
    // The worm sheds sand only on Arrakis (on Caladan it is submerged).
    if (breachSpine.active && caladanMix() < 0.25) {
      s.carry += rate * delta
      const L = breachSpine.bodyLength
      let tries = 0
      while (s.carry >= 1 && tries++ < 400) {
        s.carry -= 1
        // Sand pours from a handful of spots (folds between plates), forming streams.
        const spot = Math.floor(Math.random() * POUR_SPOTS)
        const along = L * (0.14 + (spot + 0.5) / POUR_SPOTS * 0.68) + (Math.random() - 0.5) * 1.6
        arcPoint(breachSpine.headAngle, along, L, breachSpine.time, s.local)
        spineToWorld(s.local, s.world)
        if (s.world.y < 4) continue // only from segments well above the sand
        arcPoint(breachSpine.headAngle, along - 1, L, breachSpine.time, s.ahead)
        spineToWorld(s.ahead, s.worldAhead)

        const i = s.next
        s.next = (s.next + 1) % count
        const r = BODY_RADIUS * (1 - 0.55 * (along / L))
        const a = Math.random() * Math.PI * 2
        const k = i * 3
        // From the flanks and underside of the body.
        pos[k] = s.world.x + Math.cos(a) * r * 0.5
        pos[k + 1] = s.world.y - r * (0.55 + Math.random() * 0.35)
        pos[k + 2] = s.world.z + Math.sin(a) * r * 0.5
        // A share of the body's forward motion, then gravity takes over.
        const speed = ARC_SPEED * ARC_RADIUS * 0.22
        vel[k] = (s.worldAhead.x - s.world.x) * speed + (Math.random() - 0.5) * 0.8
        vel[k + 1] = -Math.random() * 1.5
        vel[k + 2] = (s.worldAhead.z - s.world.z) * speed + (Math.random() - 0.5) * 0.8
        age[i] = 0
      }
    } else {
      s.carry = 0
    }

    // --- Integrate --------------------------------------------------------------------
    for (let i = 0; i < count; i++) {
      const k = i * 3
      if (pos[k + 1] <= DEAD_Y) continue
      age[i] += delta
      if (age[i] > 6 || pos[k + 1] < -14) {
        pos[k + 1] = DEAD_Y
        continue
      }
      vel[k + 1] -= GRAVITY * delta
      // Light air drag + a little wind drift.
      vel[k] += (1.2 - vel[k] * 0.6) * delta
      vel[k + 2] += (0.3 - vel[k + 2] * 0.6) * delta
      pos[k] += vel[k] * delta
      pos[k + 1] += vel[k + 1] * delta
      pos[k + 2] += vel[k + 2] * delta
    }
    posAttr.needsUpdate = true
  })

  return (
    <points geometry={geometry} frustumCulled={false} renderOrder={4}>
      <shaderMaterial
        ref={material}
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        fog
      />
    </points>
  )
}
