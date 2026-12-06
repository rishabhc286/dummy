import { useEffect, useState } from 'react'

/**
 * high   — full scene (desktop, capable GPU)
 * low    — reduced scene (mobile / coarse pointer / few cores)
 * static — no WebGL: CSS backdrop (reduced motion or WebGL unavailable)
 */
export type DeviceTier = 'high' | 'low' | 'static'

function hasWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas')
    return !!(canvas.getContext('webgl2') || canvas.getContext('webgl'))
  } catch {
    return false
  }
}

function detectTier(): DeviceTier {
  if (typeof window === 'undefined') return 'static'
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return 'static'
  if (!hasWebGL()) return 'static'

  const small = window.matchMedia('(max-width: 767px)').matches
  const coarse = window.matchMedia('(pointer: coarse)').matches
  const fewCores = (navigator.hardwareConcurrency ?? 8) <= 4
  return small || coarse || fewCores ? 'low' : 'high'
}

export function useDeviceTier(): DeviceTier {
  const [tier, setTier] = useState<DeviceTier>(detectTier)

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onChange = () => setTier(detectTier())
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  return tier
}
