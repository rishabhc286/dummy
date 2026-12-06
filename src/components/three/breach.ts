// Shared breach choreography for both sandworms (glTF model and procedural fallback).
// The worm travels along a circular arc whose center sits below the sand: the head
// surfaces, arcs overhead and dives, with the body trailing along the same arc.

import type { Camera, Group, PerspectiveCamera } from 'three'
import { planetState } from '../../lib/planet'
import { thumper } from '../../lib/thumper'
import { lateralFactor } from './journey'

/** Breach arc radius and how far its center sits below the sand (world units). */
export const ARC_RADIUS = 27
export const ARC_DEPTH = 10
/** Head angular speed along the arc (rad/s). */
export const ARC_SPEED = 0.36
const REST_SECONDS = 5
const FIRST_BREACH_DELAY = 1.5

const SURFACE_ANGLE = Math.acos(ARC_DEPTH / ARC_RADIUS)

/**
 * Read-only telemetry for effects (sand dust): the two points where the worm's body
 * crosses the sand surface, and how strongly each is erupting (0..1).
 * Written by updateBreach(); never affects the worm itself.
 */
export const breachDust = {
  entry: { x: 0, z: 0, strength: 0 },
  exit: { x: 0, z: 0, strength: 0 },
}

/**
 * Read-only telemetry: where the worm's spine is right now, so effects (sand shedding)
 * can sample it with arcPoint(). Group space → world is a Y rotation + translation.
 */
export const breachSpine = {
  active: false,
  headAngle: 0,
  bodyLength: 0,
  time: 0,
  x: 0,
  y: 0,
  z: 0,
  rotY: 0,
}

/** Group-space point (from arcPoint) → world space, written into `out`. */
export function spineToWorld(local: { x: number; y: number; z: number }, out: { set: (x: number, y: number, z: number) => unknown }) {
  const c = Math.cos(breachSpine.rotY)
  const s = Math.sin(breachSpine.rotY)
  out.set(
    breachSpine.x + local.x * c + local.z * s,
    breachSpine.y + local.y,
    breachSpine.z - local.x * s + local.z * c,
  )
}

const ramp = (a: number, b: number, x: number) => Math.min(Math.max((x - a) / (b - a), 0), 1)

export interface BreachState {
  cycleIndex: number
  /** Clock time the current breach started (-Infinity before the first). */
  start: number
  /** Clock time the next breach is due. */
  next: number
}

export function createBreachState(): BreachState {
  return { cycleIndex: -1, start: -Infinity, next: FIRST_BREACH_DELAY }
}

/**
 * Advances the breach cycle. Places `group` at a fresh site ahead of the camera
 * when a new cycle starts. Returns the head angle on the arc, or null while the
 * worm is resting under the sand. A thumper call (Arrakis only) cuts the rest short:
 * the worm answers as soon as the current breach is over, closer than usual.
 */
export function updateBreach(
  state: BreachState,
  group: Group,
  camera: Camera,
  time: number,
  bodyLength: number,
): number | null {
  const headStart = -SURFACE_ANGLE - 0.12
  const headEnd = SURFACE_ANGLE + bodyLength / ARC_RADIUS + 0.25
  const breachSeconds = (headEnd - headStart) / ARC_SPEED
  const cycleLength = breachSeconds + REST_SECONDS

  let called = false
  if (thumper.requested && planetState.target === 0 && time - state.start > breachSeconds) {
    state.next = time
    called = true
  }

  if (time >= state.next) {
    state.cycleIndex++
    state.start = time
    state.next = time + cycleLength
    const side = Math.random() < 0.5 ? -1 : 1
    const lateral = lateralFactor((camera as PerspectiveCamera).aspect ?? 1)
    if (called) {
      // Answering the thumper: nearer and closer to center, so it can't be missed.
      thumper.requested = false
      group.position.set(
        camera.position.x + side * (14 + Math.random() * 6) * lateral,
        0.6,
        camera.position.z - (60 + Math.random() * 8),
      )
    } else {
      group.position.set(
        camera.position.x + side * (24 + Math.random() * 12) * lateral,
        0.6,
        camera.position.z - (78 + Math.random() * 18),
      )
    }
    // Dev-only inspection aid (stripped from production): ?breachNear stages the breach close up.
    if (import.meta.env.DEV && new URLSearchParams(location.search).has('breachNear')) {
      group.position.set(camera.position.x + 6, 0.6, camera.position.z - 46)
      group.rotation.y = 0.35
    }
    group.rotation.y = (Math.random() - 0.5) * 0.9 + (Math.random() < 0.5 ? 0 : Math.PI)
  }

  const phase = time - state.start
  publishDust(group, phase, state.start === -Infinity ? -1 : breachSeconds, bodyLength)
  const head = phase > breachSeconds ? null : headStart + phase * ARC_SPEED
  thumper.wormActive = head !== null
  breachSpine.active = head !== null
  breachSpine.headAngle = head ?? 0
  breachSpine.bodyLength = bodyLength
  breachSpine.time = time
  breachSpine.x = group.position.x
  breachSpine.y = group.position.y
  breachSpine.z = group.position.z
  breachSpine.rotY = group.rotation.y
  return head
}

function publishDust(group: Group, phase: number, breachSeconds: number, bodyLength: number) {
  const { entry, exit } = breachDust
  if (breachSeconds < 0 || phase > breachSeconds) {
    entry.strength = exit.strength = 0
    return
  }
  // Surface crossings sit at ±SURFACE_ANGLE on the arc (group space, z = 0).
  const lx = Math.sin(SURFACE_ANGLE) * ARC_RADIUS
  const c = Math.cos(group.rotation.y)
  const sn = Math.sin(group.rotation.y)
  entry.x = group.position.x - lx * c
  entry.z = group.position.z + lx * sn
  exit.x = group.position.x + lx * c
  exit.z = group.position.z - lx * sn

  // Entry erupts as the head breaks the surface, settles once the tail is through.
  // (head starts 0.12 rad below the entry; the tail reaches it one body length later)
  const tailThrough = (0.12 + bodyLength / ARC_RADIUS) / ARC_SPEED
  entry.strength = ramp(0, 1.2, phase) * (1 - ramp(tailThrough - 4, tailThrough, phase))
  // Exit erupts when the head dives back in, and fades at the end of the breach.
  const headDives = (2 * SURFACE_ANGLE + 0.12) / ARC_SPEED
  exit.strength = ramp(headDives - 0.5, headDives + 1, phase) * (1 - ramp(breachSeconds - 2.5, breachSeconds, phase))
}

/** Point on the breach arc `along` units behind the head, with a gentle sideways sway. */
export function arcPoint(
  headAngle: number,
  along: number,
  bodyLength: number,
  time: number,
  out: { set: (x: number, y: number, z: number) => unknown },
) {
  const a = headAngle - along / ARC_RADIUS
  const sway = Math.sin(along * 0.11 - time * 1.6) * 1.6 * (along / bodyLength)
  out.set(Math.sin(a) * ARC_RADIUS, -ARC_DEPTH + Math.cos(a) * ARC_RADIUS, sway)
}
