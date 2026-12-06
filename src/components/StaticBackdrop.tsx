import { usePlanetTheme } from '../context/planetTheme'

/** CSS-only desert (or Caladan sea) used when WebGL is unavailable or reduced motion is requested. */
export function StaticBackdrop() {
  const { planet } = usePlanetTheme()
  if (planet === 'caladan') {
    return (
      <div aria-hidden className="fixed inset-0 overflow-hidden bg-[#050c14]">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_30%_22%_at_68%_30%,rgb(203_213_225/0.16),transparent_70%)]" />
        <div className="absolute inset-0 bg-[linear-gradient(to_bottom,#050c14_0%,#0c1824_58%,#0c1824_60%,transparent_60%)]" />
        <svg className="absolute bottom-0 left-0 h-[48%] w-full" viewBox="0 0 1440 480" preserveAspectRatio="none">
          <path d="M0 120 C 200 100 380 140 620 112 S 1120 96 1440 118 V480 H0Z" fill="#0b2030" />
          <path d="M0 210 C 260 180 520 236 860 200 S 1280 186 1440 214 V480 H0Z" fill="#1B4460" opacity="0.7" />
          <path d="M0 320 C 280 296 600 344 960 306 S 1300 300 1440 322 V480 H0Z" fill="#07141F" />
        </svg>
      </div>
    )
  }
  return (
    <div aria-hidden className="fixed inset-0 overflow-hidden bg-obsidian">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_40%_at_35%_62%,rgb(255_107_0/0.22),transparent_70%)]" />
      <div className="absolute inset-0 bg-[linear-gradient(to_bottom,#0d0907_0%,#2b160b_58%,#2b160b_60%,transparent_60%)]" />
      <svg className="absolute bottom-0 left-0 h-[48%] w-full" viewBox="0 0 1440 480" preserveAspectRatio="none">
        <path d="M0 140 C 240 60 420 180 700 110 S 1180 40 1440 120 V480 H0Z" fill="#5a2f18" />
        <path d="M0 230 C 300 150 520 280 860 200 S 1280 170 1440 230 V480 H0Z" fill="#8C4A27" opacity="0.85" />
        <path d="M0 330 C 260 270 600 380 960 300 S 1300 290 1440 330 V480 H0Z" fill="#3a1d0e" />
      </svg>
    </div>
  )
}
