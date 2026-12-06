import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import {
  BoxGeometry,
  CanvasTexture,
  Color,
  Mesh,
  MeshStandardMaterial,
  RepeatWrapping,
  SRGBColorSpace,
  type Material,
} from 'three'
import { MONOLITHS } from './monolithLayout'
import { caladanMix } from './planet'

/** Deterministic PRNG so every load carves the same glyphs. */
function mulberry32(seed: number) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Brutalist engraved glyph column: white lines on black, used as an emissive map. */
function makeGlyphTexture(seed: number): CanvasTexture {
  const rand = mulberry32(seed)
  const w = 256
  const h = 1024
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, w, h)
  ctx.strokeStyle = '#fff'
  ctx.fillStyle = '#fff'
  ctx.lineCap = 'square'

  const spine = w * (0.28 + rand() * 0.2)
  const top = h * 0.07
  const bottom = h * 0.9

  // Main channel
  ctx.lineWidth = 4
  ctx.beginPath()
  ctx.moveTo(spine, top)
  ctx.lineTo(spine, bottom)
  ctx.stroke()

  // Ticks branching off the channel
  ctx.lineWidth = 2.5
  for (let y = top + 30; y < bottom - 20; y += 22 + rand() * 40) {
    const len = 12 + rand() * (w * 0.5)
    const dir = rand() > 0.3 ? 1 : -1
    ctx.beginPath()
    ctx.moveTo(spine, y)
    ctx.lineTo(Math.min(Math.max(spine + dir * len, 18), w - 18), y)
    ctx.stroke()
    if (rand() > 0.75) ctx.fillRect(spine + dir * len - 4, y - 4, 8, 8)
  }

  // Rings on the channel
  ctx.lineWidth = 3
  const rings = 2 + Math.floor(rand() * 2)
  for (let i = 0; i < rings; i++) {
    const y = top + 80 + rand() * (bottom - top - 160)
    const r = 16 + rand() * 26
    ctx.beginPath()
    ctx.arc(spine, y, r, 0, Math.PI * 2)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(spine, y, r * 0.4, 0, Math.PI * 2)
    ctx.fill()
  }

  // Outlined slabs
  ctx.lineWidth = 2
  for (let i = 0; i < 3; i++) {
    const rw = 30 + rand() * 70
    const rh = 20 + rand() * 90
    const x = 20 + rand() * (w - rw - 40)
    const y = top + rand() * (bottom - top - rh)
    ctx.strokeRect(x, y, rw, rh)
  }

  // Base band
  ctx.lineWidth = 3
  ctx.strokeRect(14, bottom + 14, w - 28, 26)

  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

/** Fine grain for a rough, pitted basalt surface (bump map). */
function makeGrainTexture(): CanvasTexture {
  const rand = mulberry32(7)
  const size = 128
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  const img = ctx.createImageData(size, size)
  for (let i = 0; i < size * size; i++) {
    const v = 90 + rand() * 120
    img.data[i * 4] = v
    img.data[i * 4 + 1] = v
    img.data[i * 4 + 2] = v
    img.data[i * 4 + 3] = 255
  }
  ctx.putImageData(img, 0, 0)
  const tex = new CanvasTexture(canvas)
  tex.wrapS = tex.wrapT = RepeatWrapping
  tex.repeat.set(3, 12)
  return tex
}

/** Horizontal camera distance at which a monolith starts rising / is fully risen. */
const EMERGE_FAR = 150
const EMERGE_NEAR = 100

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1)
  return t * t * (3 - 2 * t)
}
const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3)

const BASALT = new Color('#17120f')
const SPICE = new Color('#FF6B00')

/**
 * Caladan look: the same slabs, rain-slicked — cool blue-black slate with a wet sheen
 * that catches the moon, the glyphs burning Atreides cyan. Mix 0 = the Arrakis values.
 */
const SLATE = new Color('#0c141c')
const CYAN = new Color('#38BDF8')
const LOOK = {
  arrakis: { stoneRough: 0.9, carvedRough: 0.85, metal: 0.08, bump: 1.5, glow: 1 },
  caladan: { stoneRough: 0.38, carvedRough: 0.34, metal: 0.22, bump: 0.6, glow: 1.05 },
}
const mixf = (a: number, b: number, t: number) => a + (b - a) * t

/** Applies the planet look (mix m) to the plain stone; returns the glyph glow factor. */
function applyStoneLook(stone: MeshStandardMaterial, m: number) {
  const { arrakis: A, caladan: C } = LOOK
  stone.color.lerpColors(BASALT, SLATE, m)
  stone.roughness = mixf(A.stoneRough, C.stoneRough, m)
  stone.metalness = mixf(A.metal, C.metal, m)
  stone.bumpScale = mixf(A.bump, C.bump, m)
  return mixf(A.glow, C.glow, m)
}

/** Engraved faces follow the stone; glyphs shift from spice to Atreides cyan. */
function applyCarvedLook(carved: MeshStandardMaterial, stone: MeshStandardMaterial, m: number) {
  carved.color.copy(stone.color)
  carved.roughness = mixf(LOOK.arrakis.carvedRough, LOOK.caladan.carvedRough, m)
  carved.metalness = stone.metalness
  carved.bumpScale = stone.bumpScale
  carved.emissive.lerpColors(SPICE, CYAN, m)
}

export function Monoliths() {
  const built = useMemo(() => {
    const grain = makeGrainTexture()
    const stone = new MeshStandardMaterial({
      color: BASALT,
      roughness: 0.9,
      metalness: 0.08,
      bumpMap: grain,
      bumpScale: 1.5,
    })
    const items = MONOLITHS.map((spec) => {
      const glyphs = makeGlyphTexture(spec.seed)
      const carved = new MeshStandardMaterial({
        color: BASALT,
        roughness: 0.85,
        metalness: 0.08,
        bumpMap: grain,
        bumpScale: 1.5,
        emissive: SPICE,
        emissiveMap: glyphs,
        emissiveIntensity: 1.6,
      })
      const geometry = new BoxGeometry(...spec.size)
      // Box face order: +x, -x, +y, -y, +z, -z — glyphs only on the broad faces.
      const materials: Material[] = [stone, stone, stone, stone, carved, carved]
      return { spec, geometry, materials, carved, glyphs, rise: 0 }
    })
    return { grain, stone, items }
  }, [])

  useEffect(
    () => () => {
      built.grain.dispose()
      built.stone.dispose()
      for (const it of built.items) {
        it.geometry.dispose()
        it.carved.dispose()
        it.glyphs.dispose()
      }
    },
    [built],
  )

  const meshes = useRef<(Mesh | null)[]>([])

  useFrame(({ clock, camera }) => {
    const t = clock.elapsedTime
    const m = caladanMix()
    const glow = applyStoneLook(built.stone, m)
    built.items.forEach((it, i) => {
      const [x, baseY, z] = it.spec.position
      const height = it.spec.size[1]
      const dist = Math.hypot(camera.position.x - x, camera.position.z - z)

      // Emerge from the sand as the camera approaches; sink back when it retreats.
      const target = smoothstep(EMERGE_FAR, EMERGE_NEAR, dist)
      it.rise = target
      const mesh = meshes.current[i]
      if (mesh) {
        mesh.visible = it.rise > 0.001
        mesh.position.y = baseY + height / 2 - (1 - easeOutCubic(it.rise)) * (height + 6)
      }

      // Slow breathing pulse; engravings flare as the camera draws near.
      const near = 1 - Math.min(dist / 90, 1)
      applyCarvedLook(it.carved, built.stone, m)
      it.carved.emissiveIntensity = (1.1 + Math.sin(t * 0.9 + i * 1.7) * 0.35) * (1 + near * 1.2) * glow
    })
  })

  return (
    <group>
      {built.items.map(({ spec, geometry, materials }, i) => (
        <mesh
          key={spec.seed}
          ref={(m) => {
            meshes.current[i] = m
          }}
          visible={false}
          geometry={geometry}
          material={materials}
          position={[spec.position[0], spec.position[1] + spec.size[1] / 2, spec.position[2]]}
          rotation={spec.rotation}
        />
      ))}
    </group>
  )
}
