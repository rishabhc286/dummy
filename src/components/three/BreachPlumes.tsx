import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import {
  CanvasTexture,
  Color,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  LinearMipmapLinearFilter,
  PlaneGeometry,
  ShaderMaterial,
  SRGBColorSpace,
  UniformsLib,
  UniformsUtils,
  Vector4,
} from 'three'
import { skyGLSL, skyUniforms } from './atmosphere'
import { breachDust } from './breach'
import { caladanMix, syncPlanetUniforms, withPlanet } from './planet'

/**
 * Billowing dust where the worm breaks the sand: soft canvas-drawn puffs that
 * expand outward, swirl upward, turn slowly and fade — at both the entry and the
 * exit point. Positions are computed on the GPU from time + per-puff seeds.
 */

const vertexShader = /* glsl */ `
  #include <common>
  #include <fog_pars_vertex>

  uniform float uTime;
  uniform vec4 uEntry; // x, z, strength
  uniform vec4 uExit;

  attribute vec4 aSeed;
  attribute float aSite; // 0 entry, 1 exit

  varying vec2 vUv;
  varying float vAlpha;
  varying float vShade;
  varying vec3 vWorld;

  void main() {
    vec4 site = aSite < 0.5 ? uEntry : uExit;
    float life = fract(uTime * (0.16 + aSeed.w * 0.12) + aSeed.x);

    // Out from the hole along a swirling spiral, then up and downwind.
    float dir = aSeed.y < 0.5 ? -1.0 : 1.0;
    float ang = aSeed.y * 6.2832 + dir * life * (1.1 + aSeed.z * 1.4);
    float radial = 2.5 + pow(life, 0.7) * (8.0 + aSeed.z * 9.0);
    vec2 xz = site.xy + vec2(cos(ang), sin(ang)) * radial + vec2(1.0, 0.25) * life * life * 7.0;
    // Heavy sand: most of the cloud rolls outward low, a share towers upward.
    float rise = pow(life, 1.15) * (3.0 + aSeed.w * aSeed.w * 18.0);
    vec3 center = vec3(xz.x, 1.6 + rise, xz.y);

    float size = 5.0 + pow(life, 0.6) * (10.0 + aSeed.z * 10.0);
    float rot = aSeed.x * 6.2832 + life * (aSeed.z - 0.5) * 2.4;
    vec2 q = position.xy;
    q = vec2(q.x * cos(rot) - q.y * sin(rot), q.x * sin(rot) + q.y * cos(rot));

    // Full billboard (camera right / up in world space).
    vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
    vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
    vec3 world = center + (right * q.x + up * q.y) * size;

    vec4 mvPosition = viewMatrix * vec4(world, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    vUv = uv;
    vWorld = world;
    // Dense and dark low in the plume, thinner and sunlit as it climbs.
    vShade = aSeed.z;
    vAlpha = site.z * smoothstep(0.0, 0.08, life) * (1.0 - smoothstep(0.35, 1.0, life)) * (0.75 + aSeed.w * 0.25);
    vAlpha *= smoothstep(4.0, 14.0, -mvPosition.z);
    #include <fog_vertex>
  }
`

const fragmentShader = /* glsl */ `
  #include <common>
  #include <fog_pars_fragment>
  ${skyGLSL}

  uniform sampler2D uMap;
  uniform vec3 uLight;
  uniform vec3 uDark;

  varying vec2 vUv;
  varying float vAlpha;
  varying float vShade;
  varying vec3 vWorld;

  void main() {
    float a = texture2D(uMap, vUv).a * vAlpha;
    // Melt into the sand instead of slicing through it.
    a *= smoothstep(0.6, 3.2, vWorld.y);
    if (a < 0.004) discard;

    // Backlit by the low sun: dense dark cores, warmer and lighter where it thins out.
    float height = smoothstep(1.0, 18.0, vWorld.y);
    vec3 col = mix(uDark * 0.8, uLight, clamp(height * 0.65 + vShade * 0.3, 0.0, 1.0));
    vec3 viewDir = normalize(vWorld - cameraPosition);
    col *= 0.85 + 0.55 * pow(max(dot(viewDir, normalize(uSkySunDir)), 0.0), 6.0);

    #ifdef USE_FOG
      float fogF = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
      vec3 dir = vWorld - cameraPosition;
      dir.y = max(dir.y, 0.0);
      // Dust is itself airborne haze: keep more of its own color than solid terrain does.
      col = mix(col, skyColor(dir), fogF * 0.6);
    #endif

    gl_FragColor = vec4(col, a);
    #include <colorspace_fragment>
  }
`

/** A soft, lumpy cloud puff: overlapping radial gradients, so it billows instead of reading as a disc. */
function makePuffTexture(): CanvasTexture {
  const size = 128
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')!
  const blob = (x: number, y: number, r: number, a: number) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, `rgba(255,255,255,${a})`)
    g.addColorStop(0.45, `rgba(255,255,255,${a * 0.55})`)
    g.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  }
  blob(64, 64, 60, 0.55)
  for (let i = 0; i < 9; i++) {
    const ang = (i / 9) * Math.PI * 2 + Math.random() * 0.6
    const d = 12 + Math.random() * 16
    blob(64 + Math.cos(ang) * d, 64 + Math.sin(ang) * d, 22 + Math.random() * 16, 0.32)
  }
  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  tex.minFilter = LinearMipmapLinearFilter
  return tex
}

function buildGeometry(perSite: number): InstancedBufferGeometry {
  const plane = new PlaneGeometry(1, 1)
  const g = new InstancedBufferGeometry()
  g.index = plane.index
  g.setAttribute('position', plane.getAttribute('position'))
  g.setAttribute('uv', plane.getAttribute('uv'))
  const total = perSite * 2
  const seeds = new Float32Array(total * 4)
  const sites = new Float32Array(total)
  for (let i = 0; i < total; i++) {
    for (let k = 0; k < 4; k++) seeds[i * 4 + k] = Math.random()
    sites[i] = i < perSite ? 0 : 1
  }
  g.setAttribute('aSeed', new InstancedBufferAttribute(seeds, 4))
  g.setAttribute('aSite', new InstancedBufferAttribute(sites, 1))
  g.instanceCount = total
  return g
}

interface BreachPlumesProps {
  /** Puffs per breach point (entry and exit each get this many). */
  perSite: number
}

export function BreachPlumes({ perSite }: BreachPlumesProps) {
  const material = useRef<ShaderMaterial>(null)
  const geometry = useMemo(() => buildGeometry(perSite), [perSite])
  const texture = useMemo(() => makePuffTexture(), [])
  useEffect(
    () => () => {
      geometry.dispose()
      texture.dispose()
    },
    [geometry, texture],
  )

  const uniforms = useMemo(
    () =>
      withPlanet({
      ...UniformsUtils.merge([UniformsLib.fog, skyUniforms()]),
      uTime: { value: 0 },
      uEntry: { value: new Vector4() },
      uExit: { value: new Vector4() },
      uMap: { value: texture },
      uLight: { value: new Color('#C88349') },
      uDark: { value: new Color('#8C4A22') },
    }),
    [texture],
  )

  useFrame((_, delta) => {
    const m = material.current
    if (!m) return
    const u = m.uniforms
    u.uTime.value += Math.min(delta, 0.1)
    syncPlanetUniforms(u)
    const { entry, exit } = breachDust
    // No sand to throw once the desert has become the Caladan sea.
    const k = 1 - caladanMix()
    ;(u.uEntry.value as Vector4).set(entry.x, entry.z, entry.strength * k, 0)
    ;(u.uExit.value as Vector4).set(exit.x, exit.z, exit.strength * k, 0)
  })

  return (
    <mesh geometry={geometry} frustumCulled={false} renderOrder={3}>
      <shaderMaterial
        ref={material}
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        fog
      />
    </mesh>
  )
}
