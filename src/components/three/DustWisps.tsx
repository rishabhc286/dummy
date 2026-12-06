import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import {
  Color,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  PlaneGeometry,
  ShaderMaterial,
  UniformsLib,
  UniformsUtils,
  Vector3,
} from 'three'
import { duneHeightGLSL, PALETTE, skyGLSL, skyUniforms } from './atmosphere'
import { syncPlanetUniforms, withPlanet } from './planet'
import { simplexNoise2D } from './noise.glsl'


const vertexShader = /* glsl */ `
  #include <common>
  #include <fog_pars_vertex>
  ${simplexNoise2D}
  ${duneHeightGLSL}

  uniform float uTime;
  uniform vec3 uCam;

  attribute vec4 aSeed;

  varying vec2 vUv;
  varying float vAlpha;
  varying float vSeed;
  varying vec3 vWorld;

  void main() {
    vec3 center;
    vec2 size;
    float alpha;

    // Ambient wisp: world-anchored, recycled through a band ahead of the camera,
    // drifting downwind and hugging the dune surface. (Breach plumes: BreachPlumes.)
    float span = 150.0;
    float z = uCam.z - 12.0 - mod(uCam.z - 12.0 - aSeed.y * span, span);
    float x = mod(aSeed.x * 160.0 + uTime * (1.4 + aSeed.w * 2.2) - uCam.x + 80.0, 160.0) + uCam.x - 80.0;
    size = vec2(24.0 + aSeed.z * 26.0, 4.0 + aSeed.w * 4.5);
    center = vec3(x, duneHeight(vec2(x, z)) + size.y * 0.3, z);
    float dz = uCam.z - z;
    alpha = smoothstep(12.0, 32.0, dz) * (1.0 - smoothstep(115.0, 160.0, dz));
    alpha *= 0.32 * (0.5 + 0.5 * aSeed.z);

    // Cylindrical billboard: faces the camera, stays upright.
    vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
    right = normalize(vec3(right.x, 0.0, right.z));
    vec3 world = center + right * position.x * size.x + vec3(0.0, 1.0, 0.0) * position.y * size.y;

    vec4 mvPosition = viewMatrix * vec4(world, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    vUv = uv;
    vSeed = aSeed.x * 37.0 + aSeed.y * 11.0;
    vWorld = world;
    // Never fill the lens with dust when one passes close to the camera.
    vAlpha = alpha * smoothstep(3.0, 16.0, -mvPosition.z);
    #include <fog_vertex>
  }
`

const fragmentShader = /* glsl */ `
  #include <common>
  #include <fog_pars_fragment>
  ${simplexNoise2D}
  ${skyGLSL}

  uniform float uTime;
  uniform vec3 uDust;

  varying vec2 vUv;
  varying float vAlpha;
  varying float vSeed;
  varying vec3 vWorld;

  void main() {
    vec2 c = (vUv - 0.5) * 2.0;
    float shape = 1.0 - smoothstep(0.2, 1.0, length(c));
    shape *= smoothstep(0.0, 0.32, vUv.y); // melt into the sand at the bottom edge

    // Torn, streaky wisps sliding along the wind.
    vec2 np = vec2(vUv.x * 3.0 - uTime * 0.12 - vSeed, vUv.y * 1.4 + vSeed * 0.37);
    float n = snoise(np) * 0.55 + snoise(np * 2.3 + 4.1) * 0.3 + snoise(np * 5.1 - 2.0) * 0.15;
    float a = shape * smoothstep(-0.15, 0.75, n) * vAlpha;
    if (a < 0.003) discard;

    // Dust glows when backlit by the low sun.
    vec3 viewDir = normalize(vWorld - cameraPosition);
    float forward = pow(max(dot(viewDir, normalize(uSkySunDir)), 0.0), 4.0);
    vec3 col = uDust * (0.75 + 0.7 * forward);
    // Caladan: the wisps become cold, drifting sea mist (moonlit, not sunlit).
    if (uCaladanMix > 0.0) col = mix(col, vec3(0.42, 0.5, 0.58) * (0.8 + uLightning * 0.8), uCaladanMix);

    #ifdef USE_FOG
      float fogF = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
      vec3 dir = vWorld - cameraPosition;
      dir.y = max(dir.y, 0.0);
      col = mix(col, skyColor(dir), fogF);
    #endif

    gl_FragColor = vec4(col, a);
    #include <colorspace_fragment>
  }
`

function buildGeometry(ambient: number): InstancedBufferGeometry {
  const total = ambient
  const plane = new PlaneGeometry(1, 1)
  const g = new InstancedBufferGeometry()
  g.index = plane.index
  g.setAttribute('position', plane.getAttribute('position'))
  g.setAttribute('uv', plane.getAttribute('uv'))
  const seeds = new Float32Array(total * 4)
  for (let i = 0; i < total; i++) {
    for (let k = 0; k < 4; k++) seeds[i * 4 + k] = Math.random()
  }
  g.setAttribute('aSeed', new InstancedBufferAttribute(seeds, 4))
  g.instanceCount = total
  return g
}

interface DustWispsProps {
  /** Ambient wisps. */
  count: number
}

export function DustWisps({ count }: DustWispsProps) {
  const material = useRef<ShaderMaterial>(null)
  const geometry = useMemo(() => buildGeometry(count), [count])
  useEffect(() => () => geometry.dispose(), [geometry])

  const uniforms = useMemo(
    () =>
      withPlanet(UniformsUtils.merge([
        UniformsLib.fog,
        skyUniforms(),
        {
          uTime: { value: 0 },
          uCam: { value: new Vector3() },
          uDust: { value: new Color(PALETTE.dust) },
        },
      ])),
    [],
  )

  useFrame(({ camera }, delta) => {
    const m = material.current
    if (!m) return
    const u = m.uniforms
    u.uTime.value += Math.min(delta, 0.1)
    syncPlanetUniforms(u)
    ;(u.uCam.value as Vector3).copy(camera.position)
  })

  return (
    <mesh geometry={geometry} frustumCulled={false} renderOrder={2}>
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
