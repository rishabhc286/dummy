import type { ReactNode } from 'react'

export function Container({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`mx-auto w-full max-w-[1440px] px-6 md:px-10 ${className}`}>{children}</div>
}

type Tone = 'solid' | 'veil' | 'clear'

const TONE_BG: Record<Tone, string> = {
  solid: 'bg-obsidian',
  // Desert glimmers through faintly, so glass cards have something to blur.
  veil: 'bg-obsidian/80',
  clear: '',
}
const FADE: Record<Tone, string> = {
  solid: 'to-obsidian',
  veil: 'to-obsidian/80',
  clear: '',
}

interface SectionProps {
  id?: string
  children: ReactNode
  className?: string
  /**
   * solid: opaque obsidian content section.
   * veil: translucent obsidian — the scene shows through dimly (behind HUD cards).
   * clear: transparent — the 3D desert shows through.
   */
  tone?: Tone
  /** Soft gradient into this section from the scene above. */
  fadeTop?: boolean
}

export function Section({ id, children, className = '', tone = 'solid', fadeTop = false }: SectionProps) {
  return (
    <section id={id} className={`relative ${TONE_BG[tone]} ${className}`}>
      {tone !== 'clear' && fadeTop && (
        <div aria-hidden className={`pointer-events-none absolute inset-x-0 -top-48 h-48 bg-gradient-to-b from-transparent ${FADE[tone]}`} />
      )}
      {children}
    </section>
  )
}
