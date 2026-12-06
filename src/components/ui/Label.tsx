interface LabelProps {
  index?: string
  children: string
  className?: string
}

/** Mono HUD label: "(02) — BRIEFING". */
export function Label({ index, children, className = '' }: LabelProps) {
  return (
    <div className={`flex items-center gap-3 font-mono text-[11px] uppercase tracking-[0.28em] text-sand/55 ${className}`}>
      {index && <span className="text-spice">({index})</span>}
      <span aria-hidden className="h-px w-8 bg-sand/25" />
      <span>{children}</span>
    </div>
  )
}
