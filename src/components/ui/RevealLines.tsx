import type { ElementType, ReactNode } from 'react'
import { useInView } from '../../hooks/useInView'

interface RevealLinesProps {
  lines: ReactNode[]
  as?: ElementType
  className?: string
  /** Delay before the first line, ms. */
  delay?: number
  /** Stagger between lines, ms. */
  stagger?: number
  /** Force the trigger (e.g. after a preloader) instead of waiting for scroll-in. */
  play?: boolean
}

/** Big headings: each line slides up from behind a mask, staggered. */
export function RevealLines({ lines, as: Tag = 'h2', className = '', delay = 0, stagger = 90, play }: RevealLinesProps) {
  const [ref, seen] = useInView<HTMLElement>()
  const inView = play ?? seen
  return (
    <Tag ref={ref} className={`${inView ? 'is-in' : ''} ${className}`}>
      {lines.map((line, i) => (
        <span key={i} className="line-mask">
          <span style={{ transitionDelay: `${delay + i * stagger}ms` }}>{line}</span>
        </span>
      ))}
    </Tag>
  )
}
