import { lazy, Suspense, useCallback, useState } from 'react'
import { Nav } from './components/Nav'
import { Preloader } from './components/Preloader'
import { About } from './components/sections/About'
import { Faq } from './components/sections/Faq'
import { Footer } from './components/sections/Footer'
import { Hero } from './components/sections/Hero'
import { Interlude } from './components/sections/Interlude'
import { Mission } from './components/sections/Mission'
import { Prizes } from './components/sections/Prizes'
import { Schedule } from './components/sections/Schedule'
import { Sponsors } from './components/sections/Sponsors'
import { Thumper } from './components/sections/Thumper'
import { Tracks } from './components/sections/Tracks'
import { StaticBackdrop } from './components/StaticBackdrop'
import { useDeviceTier } from './hooks/useDeviceTier'
import { useLenis } from './hooks/useLenis'

// three.js + R3F live in their own chunk; the page paints before it arrives.
const DesertScene = lazy(() => import('./components/three/DesertScene'))

export default function App() {
  const tier = useDeviceTier()
  const [ready, setReady] = useState(false)
  const done = useCallback(() => setReady(true), [])
  useLenis(ready)

  return (
    <div className="grain relative">
      {!ready && <Preloader onDone={done} />}

      <div aria-hidden className="fixed inset-0 z-0">
        {tier === 'static' ? (
          <StaticBackdrop />
        ) : (
          <Suspense fallback={<StaticBackdrop />}>
            <DesertScene tier={tier} />
          </Suspense>
        )}
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_55%,color-mix(in_srgb,var(--color-obsidian)_60%,transparent)_100%)]" />
      </div>

      <Nav />
      <main className="relative z-10">
        <Hero ready={ready} />
        <About />
        <Mission />
        <Tracks />
        <Interlude />
        <Thumper sceneLive={tier !== 'static'} />
        <Schedule />
        <Prizes />
        <Sponsors />
        <Faq />
      </main>
      <div className="relative z-10">
        <Footer />
      </div>
    </div>
  )
}
