import { useGLTF } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Box3,
  Color,
  Group,
  MeshStandardMaterial,
  PointLight,
  Quaternion,
  Vector3,
  type Bone,
  type Mesh,
  type Object3D,
} from 'three'
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { arcPoint, createBreachState, updateBreach } from './breach'

/**
 * "Dune Sandworm" by solodovnykov — CC-BY-4.0
 * https://sketchfab.com/3d-models/dune-sandworm-9f214d9ec26044e6aae75ff105c83989
 * (credited in the site footer, as the license requires)
 */
export const SANDWORM_URL = '/models/dune_sandworm.glb'

/** Visible worm length in world units (model is normalized to this). */
const BODY_LENGTH = 72
/** Bones in the rig that form the spine, tail → head. */
const TAIL_BONE = 'Tail_20'
/** The mesh extends past the head joint by this fraction of the joint chain. */
const HEAD_OVERHANG = 0.08

const UP = new Vector3(0, 1, 0)

interface Rig {
  root: Object3D
  scale: number
  chain: Bone[]
  /** Distance of each joint from the head tip, in world units (after scaling). */
  fromTip: number[]
  /** Parent of the tail bone: the space the spine is solved in. */
  space: Object3D
  materials: MeshStandardMaterial[]
}

function buildRig(scene: Object3D): Rig {
  const root = cloneSkinned(scene)

  // Spine: walk from the tail bone through child bones (skip the mouth helper).
  const tail = root.getObjectByName(TAIL_BONE) as Bone | undefined
  if (!tail?.parent) throw new Error(`Sandworm rig: bone "${TAIL_BONE}" not found`)
  const chain: Bone[] = [tail]
  for (;;) {
    const next = chain[chain.length - 1].children.find(
      (c) => (c as Bone).isBone && !/mouth/i.test(c.name),
    ) as Bone | undefined
    if (!next) break
    chain.push(next)
  }

  // Normalize: measure in model space, then scale so the worm is BODY_LENGTH long.
  root.updateMatrixWorld(true)
  const size = new Box3().setFromObject(root).getSize(new Vector3())
  const scale = BODY_LENGTH / Math.max(size.x, size.y, size.z)

  // Joint spacing in world units = local bone offsets × the bones' world scale × our scale.
  const boneWorldScale = new Vector3().setFromMatrixScale(tail.matrixWorld).x * scale
  const along: number[] = [0]
  for (let i = 1; i < chain.length; i++) {
    along.push(along[i - 1] + chain[i].position.length() * boneWorldScale)
  }
  const chainLen = along[along.length - 1]
  const tipAt = chainLen * (1 + HEAD_OVERHANG)
  const fromTip = along.map((a) => tipAt - a)

  const materials: MeshStandardMaterial[] = []
  root.traverse((o) => {
    const mesh = o as Mesh
    if (!mesh.isMesh) return
    // Skinned bounds are computed in bind pose; the bent worm would get culled.
    mesh.frustumCulled = false
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
    mats.forEach((m) => {
      const std = m as MeshStandardMaterial
      if (!std.isMeshStandardMaterial) return
      if (/teeth/i.test(std.name)) {
        // Glowing maw: teeth catch an inner spice-orange light.
        std.emissive = new Color('#FF6B00')
        std.emissiveIntensity = 0.35
      }
      materials.push(std)
    })
  })

  return { root, scale, chain, fromTip, space: tail.parent, materials }
}

export function SandwormModel() {
  const { scene } = useGLTF(SANDWORM_URL)
  const rig = useMemo(() => buildRig(scene), [scene])
  const group = useRef<Group>(null)
  const light = useRef<PointLight>(null)
  const [breach] = useState(createBreachState)

  // Scratch state, reused every frame.
  const [s] = useState(() => ({
    tip: new Vector3(),
    dir: new Vector3(),
    acc: new Quaternion(),
    inv: new Quaternion(),
    q: new Quaternion(),
  }))
  const points = useMemo(() => rig.chain.map(() => new Vector3()), [rig])

  useEffect(() => () => rig.materials.forEach((m) => m.dispose()), [rig])

  useFrame(({ clock, camera }) => {
    const g = group.current
    if (!g) return
    const t = clock.elapsedTime

    const headAngle = updateBreach(breach, g, camera, t, BODY_LENGTH)
    g.visible = headAngle !== null
    if (headAngle === null) return
    g.updateMatrixWorld(true)

    // 1. Target joint positions on the arc (group space → world → spine space).
    arcPoint(headAngle, 0, BODY_LENGTH, t, s.tip)
    if (light.current) {
      light.current.position.copy(s.tip)
      light.current.intensity = 90 + Math.sin(t * 6) * 20
    }
    g.localToWorld(s.tip)
    rig.space.worldToLocal(s.tip)
    for (let i = 0; i < rig.chain.length; i++) {
      const p = points[i]
      arcPoint(headAngle, rig.fromTip[i], BODY_LENGTH, t, p)
      g.localToWorld(p)
      rig.space.worldToLocal(p)
    }

    // 2. Aim each bone's +Y at the next joint (the last one at the head tip).
    rig.chain[0].position.copy(points[0])
    s.acc.identity()
    for (let i = 0; i < rig.chain.length; i++) {
      const next = i < rig.chain.length - 1 ? points[i + 1] : s.tip
      s.dir.subVectors(next, points[i]).normalize()
      s.inv.copy(s.acc).invert()
      s.dir.applyQuaternion(s.inv)
      s.q.setFromUnitVectors(UP, s.dir)
      rig.chain[i].quaternion.copy(s.q)
      s.acc.multiply(s.q)
    }
  })

  return (
    <group ref={group} visible={false}>
      <group scale={rig.scale}>
        <primitive object={rig.root} />
      </group>
      <pointLight ref={light} color="#FF6B00" intensity={90} distance={45} decay={1.6} />
    </group>
  )
}
