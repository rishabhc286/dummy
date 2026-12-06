// Shared, React-free + three-free state between the Thumper section (DOM) and the
// 3D scene. The DOM writes requests and jolts; the scene consumes them in useFrame
// and reports back whether the worm is up.

export const thumper = {
  /** Set by the DOM when the meter fills; the scene clears it once it answers. */
  requested: false,
  /** Camera jolt impulse 0..1, bumped on every thump, decayed by the camera rig. */
  jolt: 0,
  /** Written by the scene: true while a breach is on screen. */
  wormActive: false,
}

/** One thump: a small camera jolt. */
export function thump(strength = 1) {
  thumper.jolt = Math.min(1, thumper.jolt + 0.55 * strength)
}

/** Asks the scene to answer: a worm breach on Arrakis, a lightning strike on Caladan. */
export function summon() {
  thumper.requested = true
}
