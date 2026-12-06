interface TickerProps {
  items: readonly string[]
  className?: string
}

/**
 * Mono HUD crawl: the items loop right-to-left in a hairline band. The list is
 * rendered twice so the -50% marquee loop is seamless. Decorative — the same facts
 * appear elsewhere on the page — so it's hidden from assistive tech.
 */
export function Ticker({ items, className = '' }: TickerProps) {
  return (
    <div
      aria-hidden
      className={`relative overflow-hidden border-y border-sand/10 bg-obsidian/70 py-3 backdrop-blur-sm [mask-image:linear-gradient(90deg,transparent,black_8%,black_92%,transparent)] ${className}`}
    >
      <div className="flex w-max animate-ticker">
        {[0, 1].map((k) => (
          <div key={k} className="flex shrink-0 items-center">
            {items.map((item) => (
              <span
                key={item}
                className="flex items-center whitespace-nowrap font-mono text-[10px] uppercase tracking-[0.3em] text-sand/60 md:text-[11px]"
              >
                {item}
                <span className="mx-6 text-[8px] text-spice md:mx-9">◆</span>
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}
