import type { ElementType, ReactNode } from 'react'

interface HudCardProps {
  children: ReactNode
  className?: string
  as?: ElementType
  /** Brighter border + spice ticks — for the featured card (e.g. grand prize). */
  hot?: boolean
}

/** Crosshair tick at a card corner: two 1px strokes meeting on the border. */
function Tick({ pos }: { pos: 'tl' | 'tr' | 'bl' | 'br' }) {
  const v = pos[0] === 't' ? '-top-px' : '-bottom-px'
  const h = pos[1] === 'l' ? '-left-px' : '-right-px'
  return (
    <span aria-hidden className={`pointer-events-none absolute ${v} ${h} h-3 w-3`}>
      <span className={`absolute ${pos[0] === 't' ? 'top-0' : 'bottom-0'} left-0 h-px w-full bg-current`} />
      <span className={`absolute ${pos[1] === 'l' ? 'left-0' : 'right-0'} top-0 h-full w-px bg-current`} />
    </span>
  )
}

/**
 * Tactical HUD card: hairline translucent amber border, dark glass backdrop,
 * corner crosshair ticks and a soft amber glow on hover.
 */
export function HudCard({ children, className = '', as: Tag = 'div', hot = false }: HudCardProps) {
  return (
    <Tag
      className={`hud-glass group/card relative border bg-black/60 backdrop-blur-md transition-[border-color,box-shadow,background-color] duration-500 hover:border-amber-500/45 hover:bg-black/70 hover:shadow-[0_0_0_1px_rgb(var(--glow-rgb)/0.08),0_0_42px_-8px_rgb(var(--glow-rgb)/0.35),inset_0_0_32px_-12px_rgb(var(--glow-rgb)/0.25)] ${
        hot ? 'border-amber-500/40' : 'border-amber-500/20'
      } ${className}`}
    >
      <span className={`contents ${hot ? 'text-spice' : 'text-amber-400/70 group-hover/card:text-spice'}`}>
        <Tick pos="tl" />
        <Tick pos="tr" />
        <Tick pos="bl" />
        <Tick pos="br" />
      </span>
      {children}
    </Tag>
  )
}
