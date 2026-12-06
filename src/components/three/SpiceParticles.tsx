import { useFrame, useThree } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, Points, ShaderMaterial } from 'three'
import { syncPlanetUniforms, withPlanet } from './planet'
import { pointer } from './pointer'

const BOX = { x: 90, yMin: 0.5, yMax: 16, zMin: -70, zMax: 18 }

const vertexShader = /* glsl */ `
  uniform float uTime;
  uniform float uSize;
  uniform float uPixelRatio;
  uniform vec2 uMouse;
  uniform float uAspect;
  uniform float uEnergy;
  uniform float uSpan;
  uniform float uCaladanMix;

  attribute float aSeed;
  attribute float aScale;

  varying float vAlpha;
  varying float vGlow;
  varying float vMix;
  varying float vMist;
  varying float vRainAlpha;
  varying float vLineW;

  void main() {
    vec3 p = position;
    float t = uTime;

    // Wind drift along +X with wrap-around, plus slow turbulent swirl.
    float speed = 1.2 + aSeed * 2.2;
    p.x = mod(p.x + t * speed + uSpan * 0.5, uSpan) - uSpan * 0.5;
    p.y += sin(t * 0.55 + aSeed * 23.0) * 0.8 + sin(t * 1.3 + p.x * 0.08) * 0.25;
    p.z += cos(t * 0.35 + aSeed * 17.0) * 0.9;

    // Caladan: the same particles become slanted, fast-falling rain, and a share of
    // them low drifting sea mist. They swoop from spice to rain as the mix rises.
    float cm = smoothstep(0.0, 1.0, uCaladanMix);
    float mist = step(aSeed, 0.16);
    vMist = mist;
    if (cm > 0.0) {
      float fall = 24.0 + aSeed * 14.0;
      vec3 rain = position;
      rain.y = mod(position.y - t * fall + aSeed * 57.0, 18.0) + 0.3;
      rain.x = mod(position.x + t * fall * 0.24 + uSpan * 0.5, uSpan) - uSpan * 0.5;
      vec3 fog = position;
      fog.x = mod(position.x + t * (0.6 + aSeed * 2.0) + uSpan * 0.5, uSpan) - uSpan * 0.5;
      fog.y = 1.2 + position.y * 0.12 + sin(t * 0.3 + aSeed * 40.0) * 0.4;
      p = mix(p, mix(rain, fog, mist), cm);
    }

    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vec4 clip = projectionMatrix * mv;

    // Mouse repulsion, computed in screen space so it feels direct.
    vec2 ndc = clip.xy / clip.w;
    vec2 d = ndc - uMouse;
    d.x *= uAspect;
    float dist = length(d);
    float influence = smoothstep(0.42, 0.0, dist);
    vec2 dir = dist > 1e-4 ? d / dist : vec2(0.0);
    dir.x /= uAspect;
    clip.xy += dir * influence * (0.06 + uEnergy * 0.18) * clip.w;
    gl_Position = clip;

    float depth = -mv.z;
    float twinkle = 0.65 + 0.35 * sin(t * (1.5 + aSeed * 3.0) + aSeed * 40.0);
    // Fade out near the camera and into the far fog.
    vAlpha = twinkle * smoothstep(1.0, 6.0, depth) * (1.0 - smoothstep(45.0, 85.0, depth));
    vGlow = influence;
    vMix = aSeed;

    float spiceSize = aScale * uSize * uPixelRatio * (1.0 + influence * 1.4) / depth;
    float rainSize = mix(1.5 + aSeed * 1.3, 7.0 + aSeed * 16.0, mist) * uSize * uPixelRatio / depth;
    gl_PointSize = mix(spiceSize, min(rainSize, 220.0), cm);
    // Rain streak width (~1px) in point-sprite units.
    vLineW = 0.9 * uPixelRatio / max(gl_PointSize, 1.0) + 0.012;
    vRainAlpha = mix(0.4, 0.06, mist) * smoothstep(1.5, 5.0, depth) * (1.0 - smoothstep(40.0, 72.0, depth));
  }
`

const fragmentShader = /* glsl */ `
  uniform vec3 uSpice;
  uniform vec3 uGold;
  uniform float uCaladanMix;
  uniform float uLightning;

  varying float vAlpha;
  varying float vGlow;
  varying float vMix;
  varying float vMist;
  varying float vRainAlpha;
  varying float vLineW;

  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float d = length(c);
    float core = smoothstep(0.5, 0.0, d);
    core = pow(core, 2.2);

    vec3 col = mix(uGold, uSpice, smoothstep(0.25, 0.9, vMix));
    col = mix(col, vec3(1.0, 0.85, 0.6), vGlow * 0.5);
    vec4 spice = vec4(col * (1.0 + vGlow * 1.5), core * vAlpha);

    if (uCaladanMix > 0.0) {
      // Thin slanted streak along the fall direction (sprite y points down).
      vec2 dir = normalize(vec2(0.24, 1.0));
      float along = dot(c, dir);
      float across = abs(c.x * dir.y - c.y * dir.x);
      float streak = (1.0 - smoothstep(0.0, vLineW, across)) * (1.0 - smoothstep(0.15, 0.5, abs(along)));
      float blob = pow(smoothstep(0.5, 0.0, d), 1.5);
      vec3 rainCol = mix(vec3(0.66, 0.78, 0.88), vec3(0.5, 0.6, 0.7), vMist) * (1.0 + uLightning * 1.6);
      vec4 rain = vec4(rainCol, mix(streak, blob, vMist) * vRainAlpha);
      spice = mix(spice, rain, uCaladanMix);
    }

    gl_FragColor = spice;
    #include <colorspace_fragment>
  }
`

function buildGeometry(count: number): BufferGeometry {
  const positions = new Float32Array(count * 3)
  const seeds = new Float32Array(count)
  const scales = new Float32Array(count)
  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * BOX.x
    // Bias toward the ground — spice hangs low over the sand.
    positions[i * 3 + 1] = BOX.yMin + Math.pow(Math.random(), 1.8) * (BOX.yMax - BOX.yMin)
    positions[i * 3 + 2] = BOX.zMin + Math.random() * (BOX.zMax - BOX.zMin)
    seeds[i] = Math.random()
    scales[i] = 0.4 + Math.pow(Math.random(), 3) * 2.2
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(positions, 3))
  g.setAttribute('aSeed', new BufferAttribute(seeds, 1))
  g.setAttribute('aScale', new BufferAttribute(scales, 1))
  return g
}

interface SpiceParticlesProps {
  count: number
}

export function SpiceParticles({ count }: SpiceParticlesProps) {
  const material = useRef<ShaderMaterial>(null)
  const points = useRef<Points>(null)
  const { size, viewport } = useThree()

  const geometry = useMemo(() => buildGeometry(count), [count])

  const uniforms = useMemo(
    () =>
      withPlanet({
      uTime: { value: 0 },
      uSize: { value: 70 },
      uPixelRatio: { value: 1 },
      uMouse: { value: [0, 0] },
      uAspect: { value: 1 },
      uEnergy: { value: 0 },
      uSpan: { value: BOX.x },
      uSpice: { value: new Color('#FF6B00') },
      uGold: { value: new Color('#D99B52') },
      }),
    [],
  )

  useFrame(({ camera }, delta) => {
    const m = material.current
    if (!m) return
    // The particle volume travels with the camera (it was authored for camera z = 22).
    if (points.current) points.current.position.set(camera.position.x * 0.5, 0, camera.position.z - 22)
    const u = m.uniforms
    u.uTime.value += Math.min(delta, 0.1)
    syncPlanetUniforms(u)
    u.uPixelRatio.value = viewport.dpr
    u.uAspect.value = size.width / Math.max(size.height, 1)
    const mouse = u.uMouse.value as number[]
    mouse[0] = pointer.sx
    mouse[1] = pointer.sy
    u.uEnergy.value = pointer.energy
  })

  return (
    <points ref={points} geometry={geometry} frustumCulled={false}>
      <shaderMaterial
        ref={material}
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={AdditiveBlending}
      />
    </points>
  )
}
