import { useGLTF } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { showcase } from '../../lib/showcase'
import {
  Box3,
  CatmullRomCurve3,
  Color,
  Euler,
  Group,
  Matrix4,
  MeshStandardMaterial,
  PerspectiveCamera,
  PointLight,
  Quaternion,
  Vector3,
  type Mesh,
  type Object3D,
} from 'three'
import { journey, lateralFactor } from './journey'
import { ModelBoundary } from './ModelBoundary'
import { caladanMix } from './planet'

/**
 * "Harkonnen Ornithopter Model (Base Blocking)" by Albert Luong — CC-BY-4.0
 * https://sketchfab.com/3d-models/harkonnen-ornithopter-model-base-blocking-4da8588a0a3f48138c842440ee848a7f
 * (credited in the site footer, as the license requires)
 *
 * Any glTF works here: it is centered + scaled automatically, and should face +Z with +Y up.
 */
export const ORNITHOPTER_URL = '/models/harkonnen_ornithopter_model_base_blocking.glb'
/** Largest dimension (wingspan) after normalization, in world units. */
const TARGET_SIZE = 5.5

// Flight paths in camera-relative world offsets.
// Pass A: hovers in the Hero sky, then banks across and past the camera.
const PASS_A = new CatmullRomCurve3([
  new Vector3(7.5, 4.6, -19),
  new Vector3(4, 3.4, -13),
  new Vector3(-3, 1.6, -6),
  new Vector3(-11, 0.6, 2),
  new Vector3(-22, 1.2, 12),
])
// Pass B: sweeps in from behind near the end and escorts the camera forward.
const PASS_B = new CatmullRomCurve3([
  new Vector3(18, 1.5, 14),
  new Vector3(12, 2.4, -3),
  new Vector3(8, 1.8, -14),
  new Vector3(6, 0.8, -22),
])

/**
 * Showcase poses for the pinned Mission chapter, in CAMERA space (x right, y up,
 * -z ahead). One per phase; yaw 0 = nose toward the viewer. The model sits opposite
 * the phase copy: left, right, left.
 */
const SHOW_KEYS = [
  { x: -2.9, y: -0.15, z: -6.6, yaw: 0.75, pitch: 0.18, roll: -0.12 }, // 01 Register — 3/4 front
  { x: 2.8, y: -0.25, z: -6.2, yaw: -1.55, pitch: 0.32, roll: 0.06 }, // 02 Build — side profile from above
  { x: -2.7, y: 0.2, z: -7.2, yaw: 2.55, pitch: -0.05, roll: 0.38 }, // 03 Pitch — banking away
]
/** Where the model waits / leaves to when neither a flight pass nor the showcase holds it. */
const OFFSCREEN = new Vector3(26, 7, -48)

const lerp = (a: number, b: number, t: number) => a + (b - a) * t

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1)
  return t * t * (3 - 2 * t)
}

/**
 * Finds wing meshes that span the whole model (both sides in one mesh, as in the
 * Harkonnen model) and wraps each in a pivot at its own center, so it can pitch.
 */
function wrapFullSpanWings(root: Object3D): Group[] {
  root.updateMatrixWorld(true)
  const total = new Box3().setFromObject(root).getSize(new Vector3())
  const span = Math.max(total.x, total.z)
  const found: Object3D[] = []
  root.traverse((o) => {
    if (o === root || found.some((f) => isAncestor(f, o))) return
    let hasMesh = false
    o.traverse((c) => (hasMesh ||= (c as Mesh).isMesh === true))
    if (!hasMesh) return
    const size = new Box3().setFromObject(o).getSize(new Vector3())
    if (size.x >= span * 0.85 && size.y <= total.y * 0.12) found.push(o)
  })
  return found.map((wing) => {
    const parent = wing.parent!
    const center = new Box3().setFromObject(wing).getCenter(new Vector3())
    parent.worldToLocal(center)
    const pivot = new Group()
    pivot.position.copy(center)
    parent.add(pivot)
    pivot.add(wing)
    wing.position.sub(center)
    return pivot
  })
}

function isAncestor(a: Object3D, o: Object3D) {
  for (let p = o.parent; p; p = p.parent) if (p === a) return true
  return false
}

/** Showcase key light: warm amber on Arrakis, cool silver-cyan moonlight on Caladan. */
const KEY_ARRAKIS = new Color('#ffb27a')
const KEY_CALADAN = new Color('#b8e4ff')

/**
 * Hull + canopy per planet. Arrakis: warm sun-baked gunmetal. Caladan: cold storm
 * steel, rain-slick, with a blue-black canopy. Mix 0 = the original Arrakis values.
 */
const HULL = {
  arrakis: { color: new Color('#1a1614'), metal: 0.85, rough: 0.25, env: 1.3 },
  // Less mirror-like at night, so the moonlight key reads on the plating.
  caladan: { color: new Color('#3a4b5c'), metal: 0.6, rough: 0.32, env: 2.1 },
}
const GLASS = {
  arrakis: { color: new Color('#0b0908'), env: 1.8 },
  caladan: { color: new Color('#06121c'), env: 2.1 },
}

function applyPlanetLook(hull: MeshStandardMaterial, glass: MeshStandardMaterial, m: number) {
  hull.color.lerpColors(HULL.arrakis.color, HULL.caladan.color, m)
  hull.metalness = HULL.arrakis.metal + (HULL.caladan.metal - HULL.arrakis.metal) * m
  hull.roughness = HULL.arrakis.rough + (HULL.caladan.rough - HULL.arrakis.rough) * m
  hull.envMapIntensity = HULL.arrakis.env + (HULL.caladan.env - HULL.arrakis.env) * m
  glass.color.lerpColors(GLASS.arrakis.color, GLASS.caladan.color, m)
  glass.envMapIntensity = GLASS.arrakis.env + (GLASS.caladan.env - GLASS.arrakis.env) * m
}

const ZERO = new Vector3()
const UP = new Vector3(0, 1, 0)
const Z_AXIS = new Vector3(0, 0, 1)

function OrnithopterModel() {
  const { scene } = useGLTF(ORNITHOPTER_URL)
  const group = useRef<Group>(null)
  const keyLight = useRef<PointLight>(null)

  const model = useMemo(() => {
    const root = scene.clone(true)
    const hull = new MeshStandardMaterial({
      color: HULL.arrakis.color,
      metalness: HULL.arrakis.metal,
      roughness: HULL.arrakis.rough,
      envMapIntensity: HULL.arrakis.env,
    })
    // Canopy keeps a separate dark mirrored glass so the cockpit still reads.
    const glass = new MeshStandardMaterial({
      color: GLASS.arrakis.color,
      metalness: 0.9,
      roughness: 0.06,
      envMapIntensity: GLASS.arrakis.env,
    })
    const wingsL: Object3D[] = []
    const wingsR: Object3D[] = []
    root.traverse((o) => {
      const mesh = o as Mesh
      if (mesh.isMesh) {
        const name = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material)?.name ?? ''
        mesh.material = /glass|canopy|window/i.test(name) ? glass : hull
      }
      if (/wing[_-]?l/i.test(o.name)) wingsL.push(o)
      else if (/wing[_-]?r/i.test(o.name)) wingsR.push(o)
    })
    const flutter = wrapFullSpanWings(root)
    const baseRotL = wingsL.map((w) => w.rotation.z)
    const baseRotR = wingsR.map((w) => w.rotation.z)

    // Normalize any model: center it and scale its largest dimension to TARGET_SIZE.
    const box = new Box3().setFromObject(root)
    const size = box.getSize(new Vector3())
    const center = box.getCenter(new Vector3())
    const k = TARGET_SIZE / Math.max(size.x, size.y, size.z, 1e-6)
    root.scale.setScalar(k)
    root.position.copy(center).multiplyScalar(-k)

    return { root, hull, glass, wingsL, wingsR, baseRotL, baseRotR, flutter }
  }, [scene])

  useEffect(
    () => () => {
      model.hull.dispose()
      model.glass.dispose()
    },
    [model],
  )

  // Mutable per-frame state lives in a ref (no allocations inside useFrame).
  const scratch = useRef(
    ({
      offset: new Vector3(),
      tan: new Vector3(),
      tanAhead: new Vector3(),
      m: new Matrix4(),
      q: new Quaternion(),
      roll: new Quaternion(),
      local: new Vector3(),
      showQ: new Quaternion(),
      euler: new Euler(0, 0, 0, 'YXZ'),
      bank: 0,
      /** Smoothed showcase progress (scroll can jump; the model glides). */
      show: 0,
    }),
  )

  useFrame(({ camera, clock }, delta) => {
    const g = group.current
    if (!g) return
    const s = scratch.current

    // Planet look: sun-baked gunmetal on Arrakis, storm steel on Caladan.
    const pm = caladanMix()
    applyPlanetLook(model.hull, model.glass, pm)
    const t = clock.elapsedTime
    const p = journey.progress

    const tA = smoothstep(0.015, 0.3, p)
    const tB = smoothstep(0.62, 0.95, p)
    const inA = tA < 1
    const inB = !inA && tB > 0
    const k = 1 - Math.exp(-delta * 3)
    const portrait = (camera as PerspectiveCamera).aspect < 1

    // Mission chapter weight: flies in as the chapter arrives, away as it leaves.
    const w = smoothstep(0, 1, showcase.enter) * (1 - smoothstep(0, 0.75, showcase.exit))
    g.visible = inA || inB || w > 0.002
    if (!g.visible) {
      if (keyLight.current) keyLight.current.intensity = 0
      return
    }

    // --- Flight pose (world): pass A / pass B, or parked off-screen between them -----
    if (inA || inB) {
      const curve = inA ? PASS_A : PASS_B
      const u = inA ? tA : tB
      curve.getPoint(u, s.offset)
      curve.getTangent(u, s.tan)
      curve.getTangent(Math.min(u + 0.06, 1), s.tanAhead)

      // Hover bob — strongest when parked, fading as it picks up speed.
      const parked = inA ? 1 - smoothstep(0, 0.25, tA) * 0.7 : 1 - smoothstep(0, 0.5, 1 - tB) * 0.7
      s.offset.y += Math.sin(t * 1.7) * 0.28 * parked
      s.offset.x += Math.sin(t * 0.9) * 0.18 * parked
      s.offset.x *= lateralFactor((camera as PerspectiveCamera).aspect)
      g.position.copy(camera.position).add(s.offset)

      // Face along the flight path (+Z forward), banking into the turn.
      const turn = s.tan.x * s.tanAhead.z - s.tan.z * s.tanAhead.x // -(yaw rate about +Y); +X is the port wing
      const targetBank = Math.max(-0.9, Math.min(0.9, turn * 9)) + Math.sin(t * 1.3) * 0.05 * parked
      s.bank += (targetBank - s.bank) * k
      s.m.lookAt(s.tan, ZERO, UP)
      s.q.setFromRotationMatrix(s.m)
      s.roll.setFromAxisAngle(Z_AXIS, s.bank)
      s.q.multiply(s.roll)
    } else {
      g.position.copy(OFFSCREEN).applyQuaternion(camera.quaternion).add(camera.position)
      s.euler.set(0.1, Math.PI * 0.85, -0.5)
      s.q.setFromEuler(s.euler).premultiply(camera.quaternion)
    }

    // --- Showcase pose (camera space), blended over the flight pose by w -------------
    if (w > 0.002) {
      s.show += (showcase.progress - s.show) * (1 - Math.exp(-delta * 4))
      const n = SHOW_KEYS.length
      const f = Math.min(Math.max(s.show * n - 0.5, 0), n - 1)
      const i = Math.min(Math.floor(f), n - 2)
      const e = smoothstep(0.25, 0.75, f - i) // hold each pose, then swing to the next
      const a = SHOW_KEYS[i]
      const b = SHOW_KEYS[i + 1]
      // Slow turntable drift within a phase, plus a gentle hover.
      const spin = (s.show * n - Math.floor(s.show * n) - 0.5) * 0.7
      s.local.set(
        lerp(a.x, b.x, e) * (portrait ? 0.12 : lateralFactor((camera as PerspectiveCamera).aspect)),
        lerp(a.y, b.y, e) + (portrait ? 1.9 : 0) + Math.sin(t * 1.4) * 0.12,
        lerp(a.z, b.z, e) - (portrait ? 2.5 : 0),
      )
      s.euler.set(lerp(a.pitch, b.pitch, e), lerp(a.yaw, b.yaw, e) + spin, lerp(a.roll, b.roll, e) + Math.sin(t * 1.1) * 0.04)
      s.showQ.setFromEuler(s.euler).premultiply(camera.quaternion)
      s.local.applyQuaternion(camera.quaternion).add(camera.position)

      g.position.lerp(s.local, w)
      s.q.slerp(s.showQ, w)
    }
    g.quaternion.slerp(s.q, w > 0.002 ? 1 - Math.exp(-delta * 6) : k)

    // Warm key light for the close-up: from upper camera-right, toward the model.
    if (keyLight.current) {
      keyLight.current.intensity = w * (90 + 70 * pm)
      keyLight.current.color.lerpColors(KEY_ARRAKIS, KEY_CALADAN, pm)
      keyLight.current.position.set(5, 4, 1).applyQuaternion(camera.quaternion).add(camera.position)
    }

    // Ornithopter wingbeat.
    const flap = Math.sin(t * 13) * 0.32
    model.wingsL.forEach((w, i) => (w.rotation.z = model.baseRotL[i] + flap))
    model.wingsR.forEach((w, i) => (w.rotation.z = model.baseRotR[i] - flap))
    // Full-span wings (one mesh across both sides): staggered pitch flutter.
    model.flutter.forEach((pivot, i) => (pivot.rotation.x = Math.sin(t * 16 + i * 2.1) * 0.22))
  })

  return (
    <>
      <group ref={group} visible={false}>
        <primitive object={model.root} />
      </group>
      <pointLight ref={keyLight} color="#ffb27a" intensity={0} distance={40} decay={2} />
    </>
  )
}

export function Ornithopter() {
  return (
    <ModelBoundary label="Ornithopter">
      <OrnithopterModel />
    </ModelBoundary>
  )
}

useGLTF.preload(ORNITHOPTER_URL)
