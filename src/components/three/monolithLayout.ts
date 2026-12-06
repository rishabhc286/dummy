// Monolith placement, shared by the monoliths and the dune shader (sand drifts).

export interface MonolithSpec {
  position: [number, number, number]
  /** width, height, depth */
  size: [number, number, number]
  rotation: [number, number, number]
  seed: number
}

// Placed beside the camera path at increasing scroll depths. The first sits at the
// Hero's right edge (clear of the title); the last is the backdrop of the final view.
export const MONOLITHS: MonolithSpec[] = [
  { position: [52, -7, -70], size: [7, 38, 2.6], rotation: [0.06, -0.55, -0.17], seed: 11 },
  { position: [-40, -8, -130], size: [6, 46, 2.4], rotation: [-0.1, 0.65, 0.21], seed: 23 },
  { position: [36, -6, -190], size: [9, 30, 3.2], rotation: [0.14, -0.3, -0.26], seed: 37 },
  { position: [-14, -9, -300], size: [6.5, 52, 2.6], rotation: [0.02, 0.4, 0.12], seed: 51 },
]

/**
 * Sand drifts piled against each monolith's base (x, z, radius, height), consumed by
 * the dune shader so the slabs sit embedded in the sand instead of on top of it.
 */
export const MONOLITH_MOUNDS: [number, number, number, number][] = MONOLITHS.map((m) => [
  m.position[0],
  m.position[2],
  Math.max(m.size[0], m.size[2]) * 1.6 + 4,
  3.2,
])
