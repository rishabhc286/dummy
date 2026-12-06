// Shared, React-free state between the pinned "Mission" chapter (DOM) and the 3D
// ornithopter. Written by ScrollTrigger, read every frame inside useFrame.
// No three.js import here: section components may import this module.

export const showcase = {
  /** 0 → 1 while the chapter scrolls into view (before it pins). */
  enter: 0,
  /** 0 → 1 across the pinned chapter. */
  progress: 0,
  /** 0 → 1 while the chapter scrolls out of view (after it unpins). */
  exit: 0,
}
