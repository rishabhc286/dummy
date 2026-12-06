import { Environment, Lightformer } from '@react-three/drei'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  BackSide,
  Color,
  CubeTexture,
  ShaderMaterial,
  DirectionalLight,
  FogExp2,
  Group,
  HemisphereLight,
  Mesh,
  PerspectiveCamera,
  PMREMGenerator,
  Scene,
  Vector3,
  type Texture,
  type WebGLRenderTarget,
} from 'three'
import type { DeviceTier } from '../../hooks/useDeviceTier'
import { planetState } from '../../lib/planet'
import { thumper } from '../../lib/thumper'
import { FOG_DENSITY, PALETTE, skyGLSL, skyUniforms } from './atmosphere'
import { BreachPlumes } from './BreachPlumes'
import { Dunes } from './Dunes'
import { DustWisps } from './DustWisps'
import { bindJourney, cameraPosition, cameraRoll, cameraTarget, fovFor, journey } from './journey'
import { Monoliths } from './Monoliths'
import { Ornithopter } from './Ornithopter'
import { bindPointer, pointer } from './pointer'
import { ModelBoundary } from './ModelBoundary'
import { MOON_DIR, planetUniforms, syncPlanetUniforms } from './planet'
import { SandShedding } from './SandShedding'
import { Sandworm } from './Sandworm'
import { SandwormModel } from './SandwormModel'
import { SpiceParticles } from './SpiceParticles'

/** Direction of the key directional light on the models (unchanged from before). */
const SUN_DIR = new Vector3(-0.35, 0.06, -1).normalize()

const skyVertex = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const skyFragment = /* glsl */ `
  ${skyGLSL}
  varying vec3 vDir;
  void main() {
    gl_FragColor = vec4(skyColor(vDir), 1.0);
    #include <colorspace_fragment>
  }
`

/**
 * Atmospheric sky dome: dusty spice-amber horizon -> smoky umber zenith, with a
 * large diffused sun low on the horizon. Travels with the camera. Its color at the
 * horizon equals the fog color, and the dunes fade into this same function.
 */
function Sky() {
  const mesh = useRef<Mesh>(null)
  const material = useRef<ShaderMaterial>(null)
  const uniforms = useMemo(() => skyUniforms(), [])
  useFrame(({ camera }) => {
    mesh.current?.position.copy(camera.position)
    if (material.current) syncPlanetUniforms(material.current.uniforms)
  })
  return (
    <mesh ref={mesh} renderOrder={-1} frustumCulled={false}>
      <sphereGeometry args={[700, 64, 32]} />
      <shaderMaterial
        ref={material}
        side={BackSide}
        depthWrite={false}
        vertexShader={skyVertex}
        fragmentShader={skyFragment}
        uniforms={uniforms}
      />
    </mesh>
  )
}

/**
 * Drives the Arrakis ⇄ Caladan morph: eases uCaladanMix toward the planet the UI picked
 * (no hard cuts), and blends everything that isn't a custom shader — fog, background,
 * lights, reflections — plus Caladan's distant lightning and the worm submerging.
 */
const C = {
  fogA: new Color(PALETTE.fog),
  fogC: new Color('#0C1824'),
  hemiSkyA: new Color('#6b3a1c'),
  hemiSkyC: new Color('#1f3a52'),
  hemiGroundA: new Color('#0D0907'),
  hemiGroundC: new Color('#050C14'),
  keyA: new Color('#ffb070'),
  keyC: new Color('#a9c8e6'),
  fillA: new Color('#D99B52'),
  fillC: new Color('#38BDF8'),
}
const KEY_POS_A = new Vector3(SUN_DIR.x * 100, 30, SUN_DIR.z * 100)
const KEY_POS_C = new Vector3(42, 40, -100)
/**
 * Morph rate (1/s). The mix chases the target exponentially — fast at first, settling
 * gently — which tracks the ink's power3.out spread: ~70% at 0.25 s, ~90% at 0.5 s.
 * So the world under the spreading ink is already turning, not catching up afterwards.
 */
const MORPH_RATE = 4.8
/** How far the worm sinks beneath the Caladan sea. */
const SUBMERGE_DEPTH = 46

/** Double-flicker envelope of one lightning strike, t in seconds. */
function flashEnvelope(t: number) {
  if (t < 0) return 0
  if (t < 0.07) return 1
  if (t < 0.15) return 0.2
  if (t < 0.22) return 0.75
  return 0.75 * Math.exp(-(t - 0.22) * 7)
}

/**
 * Reflection maps for both planets. Each <Environment> renders into its own holder
 * scene; PlanetDriver hands the right one to the real scene, so the metal and stone
 * reflect a desert sunset on Arrakis and a moonlit storm on Caladan.
 */
const ENV = { arrakis: new Scene(), caladan: new Scene() }

/** `children` (the worm) are wrapped in the group that sinks beneath the sea. */
function PlanetDriver({ children }: { children: ReactNode }) {
  const worm = useRef<Group>(null)
  const hemi = useRef<HemisphereLight>(null)
  const key = useRef<DirectionalLight>(null)
  const fill = useRef<DirectionalLight>(null)
  // Start where the page already is (a returning Caladan visitor sees no morph on load).
  const state = useRef({ raw: planetState.target, flashT: -1, nextFlash: 2.5, strength: 1 })
  const gl = useThree((s) => s.gl)
  // Both reflection maps, pre-filtered on the first frame. three would otherwise do
  // this lazily the first time Caladan's map is used — a visible stall mid-transition.
  const envs = useRef<{ arrakis: Texture | null; caladan: Texture | null; targets: WebGLRenderTarget[] }>({
    arrakis: null,
    caladan: null,
    targets: [],
  })
  useEffect(() => {
    const e = envs.current
    return () => {
      e.targets.forEach((t) => t.dispose())
      e.targets = []
      e.arrakis = e.caladan = null
    }
  }, [])

  useFrame(({ scene }, delta) => {
    const st = state.current
    const dt = Math.min(delta, 0.1)
    const goal = planetState.target
    st.raw += (goal - st.raw) * (1 - Math.exp(-dt * MORPH_RATE))
    if (Math.abs(goal - st.raw) < 0.002) st.raw = goal
    const m = st.raw
    planetUniforms.uCaladanMix.value = m
    planetUniforms.uPlanetTime.value += dt

    // Lightning: occasional distant strikes once we're on Caladan.
    let flash = 0
    // A thumper call on Caladan has no worm to wake: the storm answers, dead ahead.
    const called = thumper.requested && goal === 1 && m > 0.6
    if (called) thumper.requested = false
    if (m > 0.6) {
      st.nextFlash -= dt
      if (st.nextFlash <= 0 || called) {
        st.flashT = 0
        st.nextFlash = 5 + Math.random() * 9
        st.strength = called ? 1 : 0.55 + Math.random() * 0.45
        const a = called ? (Math.random() - 0.5) * 0.5 : (Math.random() - 0.5) * 2.2
        planetUniforms.uFlashDir.value.set(Math.sin(a), 0.06 + Math.random() * 0.12, -Math.cos(a)).normalize()
      }
      if (st.flashT >= 0) {
        st.flashT += dt
        flash = flashEnvelope(st.flashT) * st.strength * m
        if (st.flashT > 1.2) st.flashT = -1
      }
    }
    planetUniforms.uLightning.value = flash

    const fog = scene.fog as FogExp2 | null
    if (fog) {
      fog.color.lerpColors(C.fogA, C.fogC, m)
      if (scene.background instanceof Color) scene.background.copy(fog.color)
    }
    // Swap reflection maps mid-morph, dipping the intensity so the switch never pops.
    const e = envs.current
    if (!e.caladan && ENV.arrakis.environment instanceof CubeTexture && ENV.caladan.environment instanceof CubeTexture) {
      const pmrem = new PMREMGenerator(gl)
      const a = pmrem.fromCubemap(ENV.arrakis.environment)
      const c = pmrem.fromCubemap(ENV.caladan.environment)
      pmrem.dispose()
      e.targets.push(a, c)
      e.arrakis = a.texture
      e.caladan = c.texture
    }
    const env = (m > 0.5 ? e.caladan : e.arrakis) ?? (m > 0.5 ? ENV.caladan : ENV.arrakis).environment
    if (env && scene.environment !== env) scene.environment = env
    const dip = Math.max(0, 1 - Math.abs(m - 0.5) * 4)
    scene.environmentIntensity = (1 - 0.3 * m) * (1 - 0.75 * dip)

    if (hemi.current) {
      hemi.current.color.lerpColors(C.hemiSkyA, C.hemiSkyC, m)
      hemi.current.groundColor.lerpColors(C.hemiGroundA, C.hemiGroundC, m)
      hemi.current.intensity = 0.7 - 0.15 * m + flash * 1.4
    }
    if (key.current) {
      key.current.color.lerpColors(C.keyA, C.keyC, m)
      key.current.intensity = 2.2 - 0.95 * m
      key.current.position.lerpVectors(KEY_POS_A, KEY_POS_C, m)
    }
    if (fill.current) {
      fill.current.color.lerpColors(C.fillA, C.fillC, m)
      fill.current.intensity = 0.5 + 0.25 * m + flash * 1.2
    }

    // The sandworm (and its breach) sinks beneath the sea, and rises again on Arrakis.
    const w = worm.current
    if (w) {
      w.position.y = -SUBMERGE_DEPTH * Math.pow(m, 1.4)
      w.visible = m < 0.999
    }
  })

  return (
    <>
      <group ref={worm}>{children}</group>
      {/* Low sun ahead (back-lighting silhouettes) + warm sky fill; moonlight on Caladan. */}
      <hemisphereLight ref={hemi} args={['#6b3a1c', '#0D0907', 0.7]} />
      <directionalLight ref={key} color="#ffb070" intensity={2.2} position={KEY_POS_A.toArray()} />
      <directionalLight ref={fill} color="#D99B52" intensity={0.5} position={[20, 25, 60]} />
    </>
  )
}

const _pos = new Vector3()
const _target = new Vector3()

/** Scroll glides the camera forward along an S-curve; the mouse adds parallax on top. */
const CAM_HIGH = import.meta.env.DEV && new URLSearchParams(location.search).has('camHigh')

function CameraRig() {
  useFrame(({ camera, size, clock }, delta) => {
    const cam = camera as PerspectiveCamera
    const fov = fovFor(size.width / Math.max(size.height, 1))
    if (Math.abs(cam.fov - fov) > 0.01) {
      cam.fov = fov
      cam.updateProjectionMatrix()
    }

    const k = 1 - Math.exp(-delta * 3)
    pointer.sx += (pointer.x - pointer.sx) * k
    pointer.sy += (pointer.y - pointer.sy) * k
    pointer.energy *= Math.exp(-delta * 1.8)
    thumper.jolt *= Math.exp(-delta * 6)

    const p = journey.progress
    cameraPosition(p, _pos)
    cameraTarget(p, _target)

    // Mouse parallax: shift the eye, and nudge the gaze the opposite way slightly.
    _pos.x += pointer.sx * 1.8
    _pos.y += pointer.sy * 0.9
    _target.x -= pointer.sx * 1.2
    _target.y -= pointer.sy * 0.5

    // Thumper: each thump jolts the eye — a short, damped vertical shudder.
    if (thumper.jolt > 0.001) _pos.y += Math.sin(clock.elapsedTime * 55) * thumper.jolt * 0.12

    // Dev-only inspection aid (stripped from production): ?camHigh lifts the eye.
    if (import.meta.env.DEV && CAM_HIGH) {
      _pos.y += 16
      _target.y -= 4
    }

    camera.position.copy(_pos)
    camera.lookAt(_target)
    camera.rotateZ(cameraRoll(p) - pointer.sx * 0.015)
  })
  return null
}

const MOON_FORM = MOON_DIR.clone().multiplyScalar(12)

/** Procedural studios for PBR reflections — no HDR download. Each rendered once. */
function PlanetEnvironments({ resolution }: { resolution: number }) {
  return (
    <>
      <DesertEnvironment resolution={resolution} />
      <CaladanEnvironment resolution={resolution} />
    </>
  )
}

/** Caladan: cold sea-glint horizon, storm-indigo overcast, a bright moon, Atreides-cyan rim. */
function CaladanEnvironment({ resolution }: { resolution: number }) {
  return (
    <Environment resolution={resolution} frames={1} scene={ENV.caladan}>
      <Lightformer form="rect" color="#7FA6C4" intensity={2.2} position={[-4, 0.6, -12]} scale={[24, 2.5, 1]} />
      <Lightformer form="rect" color="#1F3A52" intensity={1.2} position={[0, 12, 0]} rotation-x={Math.PI / 2} scale={[30, 30, 1]} />
      <Lightformer form="rect" color="#38BDF8" intensity={1.1} position={[12, 1, 10]} rotation-y={-Math.PI / 4} scale={[14, 4, 1]} />
      <Lightformer form="circle" color="#E6F0FA" intensity={6} position={MOON_FORM.toArray()} scale={2.5} />
    </Environment>
  )
}

function DesertEnvironment({ resolution }: { resolution: number }) {
  return (
    <Environment resolution={resolution} frames={1} scene={ENV.arrakis}>
      <Lightformer form="rect" color="#FF6B00" intensity={5} position={[-4, 0.6, -12]} scale={[24, 2.5, 1]} />
      <Lightformer form="rect" color="#D99B52" intensity={1.4} position={[0, 12, 0]} rotation-x={Math.PI / 2} scale={[30, 30, 1]} />
      <Lightformer form="rect" color="#8C4A27" intensity={0.8} position={[12, 1, 10]} rotation-y={-Math.PI / 4} scale={[14, 4, 1]} />
      <Lightformer form="ring" color="#F2E3CC" intensity={2} position={[-6, 5, 8]} scale={3} />
    </Environment>
  )
}

interface DesertSceneProps {
  tier: Exclude<DeviceTier, 'static'>
}

export default function DesertScene({ tier }: DesertSceneProps) {
  const [visible, setVisible] = useState(!document.hidden)
  const high = tier === 'high'

  useEffect(() => bindPointer(), [])
  useEffect(() => bindJourney(), [])

  useEffect(() => {
    const onVis = () => setVisible(!document.hidden)
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [])

  return (
    <Canvas
      frameloop={visible ? 'always' : 'never'}
      // Sharp on every screen: never below 1.5 (a 1x render upscaled onto a 3x phone is
      // what made the wings and worm plates jagged), capped at 2. Mobile saves its budget
      // on particle counts and terrain density instead of resolution.
      dpr={[1.5, 2]}
      camera={{ position: [0, 6.5, 22], fov: 55, near: 0.1, far: 1500 }}
      gl={{ antialias: true, powerPreference: 'high-performance', alpha: false }}
      style={{ pointerEvents: 'none' }}
      aria-hidden
    >
      <color attach="background" args={[PALETTE.fog]} />
      <fogExp2 attach="fog" args={[PALETTE.fog, FOG_DENSITY]} />

      <PlanetEnvironments resolution={high ? 128 : 32} />

      <Sky />
      <Dunes segments={high ? 300 : 150} />
      <DustWisps count={high ? 30 : 12} />
      <BreachPlumes perSite={high ? 70 : 32} />
      <SandShedding count={high ? 3200 : 900} rate={high ? 900 : 260} />
      <Monoliths />
      <PlanetDriver>
      {high ? (
        // The rigged glTF worm is heavy, so desktop only. The procedural worm
        // stands in while it downloads, and if the file is missing or broken.
        <ModelBoundary label="Sandworm" fallback={<Sandworm detail="high" />}>
          <Suspense fallback={<Sandworm detail="high" />}>
            <SandwormModel />
          </Suspense>
        </ModelBoundary>
      ) : (
        <Sandworm detail="low" />
      )}
      </PlanetDriver>
      <SpiceParticles count={high ? 1800 : 900} />
      <Suspense fallback={null}>
        <Ornithopter />
      </Suspense>
      <CameraRig />
    </Canvas>
  )
}
