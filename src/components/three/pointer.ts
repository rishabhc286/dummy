// Shared, mutable pointer state for the 3D scene.
// Written by a window listener (the canvas sits behind the HUD and never
// receives pointer events itself) and read inside useFrame — no React state.

export const pointer = {
  /** Normalized device coords, -1..1 */
  x: 0,
  y: 0,
  /** Smoothed values, updated per frame by the camera rig */
  sx: 0,
  sy: 0,
  /** 0..1 — decays when the pointer stops moving */
  energy: 0,
}

export function bindPointer(): () => void {
  const onMove = (e: PointerEvent) => {
    const nx = (e.clientX / window.innerWidth) * 2 - 1
    const ny = -((e.clientY / window.innerHeight) * 2 - 1)
    const dist = Math.hypot(nx - pointer.x, ny - pointer.y)
    pointer.energy = Math.min(1, pointer.energy + dist * 4)
    pointer.x = nx
    pointer.y = ny
  }
  window.addEventListener('pointermove', onMove, { passive: true })
  return () => window.removeEventListener('pointermove', onMove)
}
