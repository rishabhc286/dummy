import { ArrowUpRight } from 'lucide-react'
import type { Cta } from '../../data/hackathonData'

interface ButtonProps {
  cta: Cta
  variant?: 'primary' | 'ghost'
  size?: 'md' | 'lg'
  className?: string
}

/** Hard-edged CTA. Primary fills with a sand sweep on hover. */
export function Button({ cta, variant = 'primary', size = 'md', className = '' }: ButtonProps) {
  const pad = size === 'lg' ? 'h-16 px-9 text-[13px]' : 'h-12 px-6 text-[11px]'
  const look =
    variant === 'primary'
      ? 'bg-spice text-obsidian'
      : 'border border-sand/25 text-sand backdrop-blur-sm hover:border-sand/60'
  return (
    <a
      href={cta.href}
      target="_blank"
      rel="noreferrer"
      className={`group relative inline-flex items-center gap-3 overflow-hidden font-mono font-bold uppercase tracking-[0.22em] transition-colors duration-300 ${pad} ${look} ${className}`}
    >
      {variant === 'primary' && (
        <span
          aria-hidden
          className="absolute inset-0 -translate-x-[101%] bg-sand transition-transform duration-500 ease-out-expo group-hover:translate-x-0"
        />
      )}
      <span className="relative">{cta.label}</span>
      <ArrowUpRight
        size={size === 'lg' ? 18 : 15}
        strokeWidth={2.25}
        className="relative transition-transform duration-500 ease-out-expo group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:rotate-45"
      />
    </a>
  )
}
