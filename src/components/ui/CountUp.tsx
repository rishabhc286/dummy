import { useEffect, useState } from 'react'
import { useInView } from '../../hooks/useInView'

interface CountUpProps {
  /** Display value such as "600+", "$50,000" or "36" — the number inside counts up. */
  value: string
  duration?: number
  className?: string
}

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

export function CountUp({ value, duration = 1600, className = '' }: CountUpProps) {
  const [ref, inView] = useInView<HTMLSpanElement>()
  const match = value.match(/^(\D*)([\d,]+)(.*)$/)
  const target = match ? Number(match[2].replace(/,/g, '')) : 0
  const countable = match !== null
  const [n, setN] = useState(0)

  useEffect(() => {
    if (!inView || !countable) return
    let raf = 0
    const start = performance.now()
    const tick = (now: number) => {
      const t = reduced() ? 1 : Math.min((now - start) / duration, 1)
      setN(Math.round(target * (1 - Math.pow(1 - t, 4))))
      if (t < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [inView, target, duration, countable])

  if (!match) return <span className={className}>{value}</span>
  const [, prefix, digits, suffix] = match
  const formatted = digits.includes(',') ? n.toLocaleString('en-US') : String(n)
  return (
    <span ref={ref} className={`tabular-nums ${className}`} aria-label={value}>
      <span aria-hidden>
        {prefix}
        {formatted}
        {suffix}
      </span>
    </span>
  )
}
