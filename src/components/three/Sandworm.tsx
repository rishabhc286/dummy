import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  CatmullRomCurve3,
  CircleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  InstancedMesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PointLight,
  Quaternion,
  TorusGeometry,
  Vector3,
  BackSide,
} from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { arcPoint, createBreachState, updateBreach } from './breach'

const SEGMENTS = 45
const CONTROL_POINTS = 14
const BODY_LENGTH = 60
const HEAD_RADIUS = 3.3

const UP = new Vector3(0, 1, 0)

/** Segment radius along the body: thick behind the maw, tapering to the tail. */
function radiusAt(i: number) {
  const f = i / (SEGMENTS - 1)
  return HEAD_RADIUS * (1 - 0.74 * Math.pow(f, 1.25))
}

function buildSegmentGeometry() {
  // Telescoping chitin plate: wide forward lip, narrower trailing edge, faceted.
  const shell = new CylinderGeometry(1, 0.8, 2.0, 9, 1, false)
  const rim = new TorusGeometry(0.98, 0.07, 4, 9)
  rim.rotateX(Math.PI / 2)
  rim.translate(0, 0.95, 0)
  const g = mergeGeometries([shell.toNonIndexed(), rim.toNonIndexed()])!
  g.computeVertexNormals()
  shell.dispose()
  rim.dispose()
  return g
}

/** Per-frame scratch objects — no allocations inside useFrame. */
function makeScratch() {
  const points = Array.from({ length: CONTROL_POINTS }, () => new Vector3())
  return {
    points,
    // The spine: control points are rewritten every frame along the breach arc.
    curve: new CatmullRomCurve3(points, false, 'centripetal'),
    pos: new Vector3(),
    tan: new Vector3(),
    quat: new Quaternion(),
    twist: new Quaternion(),
    scale: new Vector3(),
    dummy: new Object3D(),
  }
}

interface SandwormProps {
  /** Lower-poly teeth/maw on weak devices. */
  detail?: 'high' | 'low'
}

export function Sandworm({ detail = 'high' }: SandwormProps) {
  const root = useRef<Group>(null)
  const body = useRef<InstancedMesh>(null)
  const maw = useRef<Group>(null)
  const light = useRef<PointLight>(null)

  const assets = useMemo(() => {
    const segment = buildSegmentGeometry()
    const chitin = new MeshStandardMaterial({
      color: '#1b1411',
      roughness: 0.42,
      metalness: 0.35,
      flatShading: true,
    })
    const teethCount = detail === 'high' ? 30 : 16
    const tooth = new ConeGeometry(0.17, 1.2, 5)
    tooth.rotateX(Math.PI / 2) // tip along +Z so lookAt aims it
    const teeth = new MeshStandardMaterial({
      color: '#bfa27a',
      roughness: 0.55,
      emissive: new Color('#FF6B00'),
      emissiveIntensity: 0.25,
    })
    const lip = new TorusGeometry(HEAD_RADIUS * 0.9, 0.42, 8, 28)
    lip.rotateX(Math.PI / 2)
    const glowDisc = new CircleGeometry(HEAD_RADIUS * 0.82, 32)
    glowDisc.rotateX(-Math.PI / 2)
    const glow = new MeshBasicMaterial({
      color: new Color('#FF6B00').multiplyScalar(3),
      side: DoubleSide,
      toneMapped: false,
    })
    const throat = new CylinderGeometry(HEAD_RADIUS * 0.82, HEAD_RADIUS * 0.3, 3.5, 24, 1, true)
    const throatMat = new MeshBasicMaterial({
      color: new Color('#ff4d00').multiplyScalar(1.4),
      side: BackSide,
      toneMapped: false,
    })
    return { segment, chitin, tooth, teeth, teethCount, lip, glowDisc, glow, throat, throatMat }
  }, [detail])

  useEffect(
    () => () => {
      for (const v of Object.values(assets)) {
        if (typeof v === 'object' && v && 'dispose' in v) (v as { dispose: () => void }).dispose()
      }
    },
    [assets],
  )

  const [s] = useState(makeScratch)
  const [breach] = useState(createBreachState)

  // Teeth are static within the maw: arrange once.
  const teethRef = useRef<InstancedMesh>(null)
  useEffect(() => {
    const mesh = teethRef.current
    if (!mesh) return
    const d = new Object3D()
    const n = assets.teethCount
    for (let i = 0; i < n; i++) {
      const inner = i % 2 === 1
      const a = (i / n) * Math.PI * 2
      const r = HEAD_RADIUS * (inner ? 0.55 : 0.78)
      d.position.set(Math.cos(a) * r, inner ? 0.5 : 1.0, Math.sin(a) * r)
      d.lookAt(0, inner ? 1.4 : 2.2, 0) // inward and forward, like a ring of hooks
      d.scale.setScalar(inner ? 0.7 : 1)
      d.updateMatrix()
      mesh.setMatrixAt(i, d.matrix)
    }
    mesh.instanceMatrix.needsUpdate = true
  }, [assets])

  useFrame(({ clock, camera }) => {
    const g = root.current
    const mesh = body.current
    const head = maw.current
    if (!g || !mesh || !head) return
    const t = clock.elapsedTime

    const headAngle = updateBreach(breach, g, camera, t, BODY_LENGTH)
    g.visible = headAngle !== null
    if (headAngle === null) return

    // Rewrite the spine's control points along the breach arc; body trails the head.
    for (let i = 0; i < CONTROL_POINTS; i++) {
      arcPoint(headAngle, (i / (CONTROL_POINTS - 1)) * BODY_LENGTH, BODY_LENGTH, t, s.points[i])
    }

    for (let i = 0; i < SEGMENTS; i++) {
      const u = i / (SEGMENTS - 1)
      s.curve.getPoint(u, s.pos)
      s.curve.getTangent(u, s.tan).negate() // point toward the head
      s.quat.setFromUnitVectors(UP, s.tan)
      s.twist.setFromAxisAngle(UP, i * 0.35)
      s.quat.multiply(s.twist)
      const r = radiusAt(i)
      s.scale.set(r, Math.max(r * 0.55, 0.9), r)
      s.dummy.position.copy(s.pos)
      s.dummy.quaternion.copy(s.quat)
      s.dummy.scale.copy(s.scale)
      s.dummy.updateMatrix()
      mesh.setMatrixAt(i, s.dummy.matrix)
    }
    mesh.instanceMatrix.needsUpdate = true

    // Maw rides the head, facing along the direction of travel.
    s.curve.getPoint(0, head.position)
    s.curve.getTangent(0, s.tan).negate()
    head.quaternion.setFromUnitVectors(UP, s.tan)
    head.position.addScaledVector(s.tan, 1.0)

    if (light.current) light.current.intensity = 70 + Math.sin(t * 6) * 15
  })

  return (
    <group ref={root} visible={false}>
      <instancedMesh
        ref={body}
        args={[assets.segment, assets.chitin, SEGMENTS]}
        frustumCulled={false}
      />
      <group ref={maw}>
        <mesh geometry={assets.lip} material={assets.chitin} position-y={0.9} />
        <mesh geometry={assets.glowDisc} material={assets.glow} position-y={-0.6} />
        <mesh geometry={assets.throat} material={assets.throatMat} position-y={0.6} />
        <instancedMesh ref={teethRef} args={[assets.tooth, assets.teeth, assets.teethCount]} frustumCulled={false} />
        <pointLight ref={light} color="#FF6B00" intensity={70} distance={40} decay={1.6} position-y={3} />
      </group>
    </group>
  )
}
