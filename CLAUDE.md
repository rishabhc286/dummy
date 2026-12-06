# CLAUDE.md — ARRAKIS HACK // 2026 Website

Dune-themed 3D landing page for a fictional hackathon. Single page, full-screen WebGL desert behind brutalist HUD overlays, with a second world — Caladan // Night — one ink-bleed click away.

## ⚠️ Content Rule (read first)

**Always read `HACKATHON_DETAILS.md` before changing any site content.** It is the single source of truth for copy, dates, tracks, schedule, prizes, sponsors, FAQ and contact info.

- `src/data/hackathonData.ts` must mirror `HACKATHON_DETAILS.md` exactly. When content changes, update the Markdown first, then the TS data file.
- Components must never hard-code event copy — always import from `src/data/hackathonData.ts`.

## Tech Stack

| Layer | Choice |
| --- | --- |
| Build | Vite |
| UI | React 19 + TypeScript |
| Styling | Tailwind CSS v4 (`@tailwindcss/vite`, theme tokens in `src/index.css` `@theme`) |
| 3D | three, @react-three/fiber, @react-three/drei |
| Scroll | gsap + ScrollTrigger (scrubbed scroll progress → camera journey), Lenis smooth scroll |
| Theme transition | View Transitions API + WAAPI clip-path (no extra dependency) |
| Icons | lucide-react |

Commands: `npm run dev`, `npm run build` (type-check + bundle), `npm run lint` (oxlint), `npm run preview`.

## Architecture

```
HACKATHON_DETAILS.md          # content source of truth (human-readable)
index.html                    # fonts + inline script restoring data-planet before first paint
src/
  main.tsx                    # <PlanetThemeProvider><App/></PlanetThemeProvider>
  App.tsx                     # composes background + sections
  index.css                   # @theme tokens (Arrakis) + [data-planet='caladan'] overrides + view-transition rules
  data/hackathonData.ts       # typed mirror of HACKATHON_DETAILS.md (incl. planets toggle labels, ticker, interlude, thumper copy)
  hooks/useDeviceTier.ts      # mobile / low-power / reduced-motion detection
  hooks/useLenis.ts           # Lenis smooth scroll on GSAP's ticker (ScrollTrigger in sync)
  hooks/useInView.ts          # one-shot IntersectionObserver for reveals
  lib/showcase.ts             # React-free scroll state (enter/progress/exit) shared by Mission ↔ Ornithopter
  lib/planet.ts               # React/three-free planet state: Planet type, planetState.target, applyPlanet(), localStorage
  lib/thumper.ts              # React/three-free thumper state: requested / jolt / wormActive (Thumper section ↔ scene)
  lib/inkBleed.ts             # ink-bleed transition (View Transitions clip + glowing rim; canvas flood fallback)
  context/planetTheme.ts      # PlanetThemeContext + usePlanetTheme()
  components/
    PlanetThemeProvider.tsx   # owns planet state, runs the ink bleed
    PlanetaryTransitionOverlay.tsx # rim canvas (view-transition-name: ink-rim)
    Nav.tsx                   # translucent bar, active-section marker, PlanetToggle, scanline CTA, mobile menu
    Preloader.tsx             # 000→100 intro; hero entrance waits for it (max 6 s)
    StaticBackdrop.tsx        # CSS-only desert / Caladan sea when WebGL is disabled/unavailable
    ui/                       # Button, Label, Container/Section, Reveal, RevealLines, CountUp, HudCard, Countdown, Ticker
    sections/                 # Hero (+ fact Ticker), About, Mission (pinned 3-phase chapter), Tracks, Interlude (pinned sideways tagline), Thumper (toy), Schedule, Prizes, Sponsors, Faq, Footer (final CTA)
    three/
      DesertScene.tsx         # <Canvas>, fog, sky dome, Arrakis + Caladan env maps, camera rig, PlanetDriver (lazy-loaded)
      planet.ts               # uCaladanMix / uLightning / uFlashDir / uPlanetTime + withPlanet() / syncPlanetUniforms()
      journey.ts              # GSAP ScrollTrigger progress + camera path (position/target/roll)
      pointer.ts              # shared mouse state (window listener, read in useFrame)
      atmosphere.ts           # palette, sun, fog density, duneHeight() + skyColor() (arrakisSky ⇄ caladanSky) GLSL
      Dunes.tsx               # 600×600 terrain: ridged dunes ⇄ Caladan storm ocean (surfaceHeight / oceanHeight)
      DustWisps.tsx           # ground-hugging dust wisps (cold sea mist on Caladan)
      breachTerrain.ts        # GLSL crater (bowl + bulging rim + swell) at the worm's entry/exit; uWormEntry/uWormExit
      BreachPlumes.tsx        # 2×70 canvas-textured dust puffs billowing from entry + exit (GPU-animated)
      SandShedding.tsx        # CPU-simulated golden grains pouring off the raised body; turn to mist on landing
      monolithLayout.ts       # monolith placement (also feeds sand drifts into the dune shader)
      SpiceParticles.tsx      # glowing drifting spice ⇄ slanted rain streaks + sea mist; mouse-reactive
      Monoliths.tsx           # 4 basalt slabs w/ canvas-drawn glowing glyphs; rise from sand on approach; dry basalt ⇄ wet slate
      breach.ts               # shared worm breach choreography (arc, timing, site selection) + telemetry
      SandwormModel.tsx       # glTF worm (desktop): rig bones bent along the breach arc each frame
      Sandworm.tsx            # procedural worm: CatmullRomCurve3 spine, 45 instanced plates (mobile + fallback)
      Ornithopter.tsx         # useGLTF model, gunmetal ⇄ storm-steel PBR override, wing flutter; hover → bank past → escort
      ModelBoundary.tsx       # error boundary: a broken/missing model never kills the scene
public/models/
  harkonnen_ornithopter_model_base_blocking.glb  # 3 MB  — CC-BY-4.0, Albert Luong
  dune_sandworm.glb                              # 74 MB — CC-BY-4.0, solodovnykov (needs optimizing)
```

- The 3D scene is `position: fixed` behind all content (`z-0`); sections scroll above it (`z-10`).
- **DOM ↔ scene bridges** are tiny React- and three-free modules in `src/lib/` (`showcase`, `planet`, `thumper`): sections write plain fields, `useFrame` reads them. Follow this pattern for any new interaction — section components must never import from `components/three/`.
- `DesertScene` is loaded via `React.lazy` + `Suspense` so three.js is split into its own chunk and the HTML/HUD paints first.
- Mouse position is read from a shared ref (window `pointermove`), not React state, to avoid re-renders.

### Atmosphere (seamless horizon)

- `skyColor(dir)` in `atmosphere.ts` is the single source of the sky: `#7A3E1A` exactly at the horizon → bright dusty amber band (`#D97832`) → smoky umber zenith (`#140B07`), plus a diffused low sun.
- The dunes and dust don't fade to a flat fog color: they fade toward `skyColor()` along the view direction, so distant sand melts into the sky (sun glow included) with no visible edge. `FogExp2` (`#7A3E1A`, density `FOG_DENSITY`) handles the standard-material objects (worm, ornithopter, monoliths).
- `duneHeight()` is shared by the terrain and the dust (dust sits on the sand). Keep its mean ≈ 1.8 / max ≈ 5.5 — the worm's breach plane is y = 0.6 and the camera flies at ≈ 6.5–9.
- Terrain geometry uses 3 noise octaves only: finer detail than the 2-unit vertex grid aliases into streaks. Fine detail lives in the fragment shader (ripples, grains), with `fwidth` anti-aliasing.
- The light/shadow terminator uses the macro dune normal; ripple normals only modulate brightness inside the lit area (otherwise they stripe).
- `breach.ts` publishes read-only telemetry for effects — it never moves the worm: `breachDust` (entry/exit surface points + strength 0..1) and `breachSpine` (head angle, body length, group transform; sample with `arcPoint()` + `spineToWorld()`).
- **Breach physics:** the dune vertex shader applies `breachTerrain()` (dunes collapse into a bowl at the worm's crossing level y = 0.6, ringed by a lumpy rim and an outer swell), scaled by each point's strength. The fragment shader kills ripples there, adds clumpy churned sand and deep AO down the throat, so the body never shows a clipping seam. Crater radii (~4.8 bowl / 6.4 rim / 11.5 swell) are sized for the 2-unit vertex grid and the worm's ~3.3 head radius.
- **Thumper:** the Thumper section fills a rhythm meter; when full it calls `summon()`. On Arrakis `updateBreach()` cuts the rest short and starts a nearer breach as soon as the current one ends; on Caladan `PlanetDriver` fires a full-strength lightning strike ahead instead. Each thump bumps `thumper.jolt` (camera shudder in `CameraRig`, 0 when idle so Arrakis stays pixel-identical).
- Dev-only inspection switches (stripped from production): `?breachNear` stages the breach close to the camera; `?camHigh` lifts the camera 16 units to look down on the craters.
- The Hero has a left-side scrim so the title stays legible over the bright horizon.

### 3D journey

- `journey.progress` (0→1 over the whole page) is scrubbed by ScrollTrigger (`scrub: 1.4` gives the glide). The camera travels `TRAVEL` units forward along a gentle S-curve with banking; mouse parallax is layered on top in `CameraRig`.
- Anything that must always surround the camera (dunes plane, sky dome, particles) follows `camera.position` each frame. World-anchored props (monoliths, worm breach site) are placed in world space along the path.
- Monolith z-positions map to scroll depth: camera z = `START_Z - progress * TRAVEL`. `progress` spans the whole page, so making any section taller (e.g. the pinned Interlude, the Thumper) shifts when the camera reaches each monolith — re-check the Interlude/final views after layout changes.
- Portrait screens: `fovFor()` widens the FOV and `lateralFactor()` pulls side-placed centerpieces (ornithopter, worm) toward center.
- **Ornithopter model** (`ORNITHOPTER_URL`): auto-centered and scaled; should face +Z with +Y up. Hull materials are overridden with gunmetal PBR (`#1a1614`, metalness 0.85, roughness 0.25); materials named glass/canopy get a dark mirrored glass. On Caladan (`HULL`/`GLASS`, lerped by mix) the hull becomes storm steel (`#3a4b5c`, metalness 0.6) with a blue-black canopy, and the showcase key light brightens. Wings that span the whole model in one mesh are auto-detected and pitch-flutter; nodes named `Wing_L*` / `Wing_R*` flap instead.
- **Sandworm model** (`SANDWORM_URL`): rigged (24 joints). `SandwormModel` walks the bone chain from `Tail_20` to the head and, every frame, aims each bone at the next joint on the breach arc — the skinned mesh bends like a real worm. Desktop (`high` tier) only; the procedural `Sandworm` shows on mobile, while the model downloads, and if it fails to load.
- **Mission showcase:** while `#mission` is on screen, `Ornithopter` blends (weight from `showcase.enter`/`exit`) from its flight pose into camera-space poses `SHOW_KEYS` (one per phase, opposite the copy: left / right / left), with turntable drift and a key light (warm amber on Arrakis, silver-cyan moonlight on Caladan). Portrait screens center it above the copy. Phase copy = `phases` in `hackathonData.ts`.
- Tailwind v4 `scale-*` utilities use the CSS `scale` property — don't combine them with an inline `transform` you animate (a `scale-x-0` class + JS `transform: scaleX(…)` stays invisible). Set the initial `style={{ transform: 'scaleX(0)' }}` instead.
- oxlint (`react(immutability)`) rejects mutating `useMemo` results directly inside `useFrame` (e.g. `built.stone.color.lerp…`). Do the per-frame material updates in a module-level helper that takes the material as an argument (`applyStoneLook`, `applyPlanetLook`).
- **Licenses:** both models are CC-BY-4.0. The footer credit (from `modelCredits` in `hackathonData.ts`) is legally required — never remove it while the models are used. Swapping a model means updating its credit in `HACKATHON_DETAILS.md` + `hackathonData.ts`.
- **Model weight:** `dune_sandworm.glb` is 74 MB (≈50 MB of PNG textures, 515k triangles). Before shipping, optimize it (resize textures to 1–2k WebP, simplify, meshopt-compress) — e.g. with `@gltf-transform/cli optimize` — and point `SANDWORM_URL` at the result. drei's `useGLTF` decodes meshopt out of the box.
- Reflections come from drei `<Environment>`s built from `<Lightformer>`s (rendered once, no HDR download): a desert-sunset one and a Caladan one (sea-glint horizon, indigo overcast, moon, cyan rim). Each renders into a holder scene (`ENV`); `PlanetDriver` assigns the right one to `scene.environment` mid-morph with an intensity dip.
- **Monoliths per planet:** Arrakis = dry basalt `#17120f` with spice glyphs; Caladan = rain-slick slate `#0c141c` (low roughness, light metalness) with Atreides-cyan glyphs (`LOOK` in `Monoliths.tsx`, lerped by mix).
- **Per-planet model looks** (`LOOK`, `HULL`, `GLASS`) are lerped by `caladanMix()` every frame; their `arrakis` entries are the original values, so mix 0 stays pixel-identical. Any new standard-material prop needs both looks — otherwise it reads as "still on the desert" at night.

## Planetary Themes — Arrakis // Day ⇄ Caladan // Night

- Toggle labels live in `planets` (`hackathonData.ts`, "Planetary Themes" in `HACKATHON_DETAILS.md`). The choice persists in `localStorage` (`arrakis-hack:planet`); `index.html` restores it before first paint and the scene starts at the stored mix (no morph on load).
- **Arrakis is the default and must stay pixel-identical.** Every Caladan code path is gated on `uCaladanMix > 0` (shaders) or keyed off `[data-planet='caladan']` (CSS), so mix = 0 / data-planet=arrakis renders the original look.
- **Switching:** the nav `PlanetToggle` calls `switchPlanet({x, y})` with the click point. `playInkBleed` starts a View Transition: `apply()` flips `<html data-planet>`, `planetState.target` and React state (flushSync) in one task; the live new page (`::view-transition-new(root)`) is clipped to an organic ink polygon (WAAPI keyframes, ~1 s), and the overlay canvas draws the glowing leading edge — spice `#FF6B00` into Arrakis, Atreides cyan `#38BDF8` into Caladan. Shape logic adapted from codemure-official/ink-bleed-theme-changer (MIT). No View Transitions API → canvas ink flood; reduced motion → instant switch. Chrome aborts a transition whose new frame takes > 4 s (only seen in software-GL test browsers); the switch still applies.
- **UI palette:** `index.css` re-points the theme tokens under `[data-planet='caladan']` (spice → #38BDF8, desert → #2DD4BF, obsidian → #050C14, sand → #F1F5F9, sienna → #1B4460) plus Tailwind's `--color-amber-500/400` and `--color-black`, so every utility (opacity modifiers included) follows. HudCard/Countdown carry `.hud-glass` (Caladan: `rgb(6 14 23 / .8)`); hover glow uses `--glow-rgb`. **Never hard-code palette hex/rgb in components** — use the tokens or `color-mix(in_srgb,var(--color-…)_N%,transparent)`.
- **Switch smoothness:** the ink rim's glow is stacked strokes — never canvas `shadowBlur` (a full-screen GPU blur per frame, plus a shader compile that stalled the first switch). The overlay draws one throwaway rim frame at idle (`warmInkBleed`), and both reflection maps are pre-filtered on the first frame.
- **3D morph:** `PlanetDriver` (DesertScene) chases `planetState.target` exponentially (`MORPH_RATE` 4.8/s: ~70% at 0.25 s, ~90% at 0.5 s — paced to the ink's power3.out spread, so the world under the ink is already turning; don't go back to a slow-start ease) and lerps fog/background, lights (warm sun → silver moonlight + cyan rim), `scene.environmentIntensity`, fires distant lightning, and sinks the worm group 46 units (hidden at mix 1). Shader materials must call `syncPlanetUniforms(material.uniforms)` in `useFrame` — R3F hands materials their own uniform copies, so shared references don't propagate.
  - `skyColor()` blends into `caladanSky()`: storm-indigo overcast, silver moon (MOON dir 0.42, 0.24, −1), lightning around `uFlashDir`.
  - Dunes: `surfaceHeight()` mixes dunes → `oceanHeight()` swells; fragment mixes sand → ocean (#07141F deep, #1B4460 crests, Fresnel sky reflection, moon glitter, crest foam). Sand shading is skipped at mix 1.
  - SpiceParticles → slanted rain streaks + low sea mist; DustWisps → cold mist; BreachPlumes/craters/sand shedding fade out with the worm.

## Visual Design System

### Palette

| Token | Hex | Use |
| --- | --- | --- |
| `desert` (desert gold) | `#D99B52` | Primary text accents, borders, dune highlights |
| `sienna` (burnt sienna) | `#8C4A27` | Dune shadows, secondary surfaces, muted borders |
| `spice` (spice orange) | `#FF6B00` | CTAs, active states, particles, glows — use sparingly |
| `obsidian` (obsidian dark) | `#0D0907` | Page background, panel fills, fog color |
| `sand` | `#F2E3CC` | Body text on dark |

Panels use `obsidian` at 60–80% opacity with `backdrop-blur`. Never use pure white or pure black.

**Caladan // Night** re-points the same tokens (components never change class names):

| Token | Arrakis | Caladan | Use on Caladan |
| --- | --- | --- | --- |
| `spice` | `#FF6B00` | `#38BDF8` | Atreides cyan CTAs (dark text), active states, glows |
| `desert` | `#D99B52` | `#2DD4BF` | Jade accents |
| `sienna` | `#8C4A27` | `#1B4460` | Moonlit crest |
| `obsidian` | `#0D0907` | `#050C14` | Storm-indigo background |
| `sand` | `#F2E3CC` | `#F1F5F9` | Silver-white headings; opacity steps give slate-mist body text |
| `amber-500` / `amber-400` | Tailwind | `#38BDF8` / `#2DD4BF` | HUD borders / crosshairs |
| `black` | `#000` | `#060E17` | Glass panels (`.hud-glass` → 80%) |

### Typography

- **Display:** `Cinzel` — classical Roman capitals, bold, uppercase, *positive* tracking (`tracking-[0.06em]`, small labels `0.12–0.16em`), leading ≈ 0.95–1.
- **Mono / HUD:** `JetBrains Mono` — coordinates, timers (countdown, clock), codes (`TRK-01`), metadata. Small, uppercase, wide tracking.
- **Body:** `Space Grotesk` — paragraphs, FAQ answers, list items.

### Page rhythm

- Cinematic film-poster layout: the 3D desert is shown full-bleed only in **clear** moments (Hero, Mission, Interlude quote, Thumper, final Enlist CTA); content sections are **solid** obsidian (`<Section tone="solid">`) so text never fights the scene.
- Order: Hero (+ Ticker) → About → Mission → Tracks → Interlude → Thumper → Schedule → Prizes → Sponsors → FAQ → Footer. Layout ideas for the Ticker, sideways Interlude and Thumper were adapted from a reference hackathon site (structure only; no copy or branding taken).

### Interactive / pinned sections

- **Hero Ticker** (`ui/Ticker`): mono fact crawl from `ticker`, list rendered twice for a seamless `-50%` loop (`animate-ticker`), `aria-hidden` (facts repeat elsewhere). Sits in the Hero's flow with `z-10` so About's `fadeTop` gradient doesn't cover it.
- **Interlude**: the section's height is set in JS to the line's overflow width + one screen; a sticky frame pins while GSAP scrubs the giant tagline sideways (`scrub: 0.6`), each word's opacity rises as it crosses ~90% of the viewport, `interlude.lit` words are `text-desert`, a hairline progress bar and a CSS-spinning SVG `textPath` badge sit at the bottom. A `ResizeObserver` refreshes ScrollTrigger when the webfont swaps. Reduced motion renders the original static two-line quote (`StaticInterlude`). Don't put `overflow-hidden` on the section itself — it breaks `position: sticky`; clip inside the sticky frame.
- **Thumper** (not in the nav): pointer-down / Space / Enter thumps (holding auto-repeats at a steady 520 ms beat). Gain 0.1 per thump, +0.08 when the gap matches the previous one within 22%, ~0 when mashing (< 140 ms); drains after 1.2 s idle. Full meter → `summon()` and the answer copy; it stays locked until the scene is done (`thumper.requested` / `thumper.wormActive`) and at least 4.5 s. The seismograph canvas + meter run in one rAF loop only while the section is on screen, updating via refs (React state only when the level label changes). `sceneLive` (tier ≠ static) picks the no-WebGL answer.
- Big headings use `RevealLines` (lines slide up from a mask); numbers use `CountUp`.

### Tactical HUD components

- `ui/HudCard` — the card for Tracks, Schedule and Prizes: 1px `border-amber-500/20` (`/40` when `hot`), `bg-black/60 backdrop-blur-md`, crosshair ticks on all four corners, amber glow + brighter border on hover (`group/card`).
- Card sections use `<Section tone="veil">` (obsidian/80) so the desert glimmers through and the glass blur has something to blur.
- `ui/Countdown` — hero "Countdown to ignition" from `registration.ignitionISO`; once the date passes it shows a T+ mission-elapsed counter.
- `ui/Ticker` — hairline mono crawl, spice ◆ separators, edge-masked.
- Thumper console — a `HudCard` holding the spice thump button (the section's one call to action), seismograph, five-step meter and an `aria-live` status line.
- Nav: always-visible translucent bar, active-section dot/underline (IntersectionObserver), `PlanetToggle` (sun/waves icon + two-dot indicator; label from `xl`), CTA `registration.navCta` with the `.scanlines` hover effect (in `index.css`). Lenis handles smooth anchor scrolling (offset −80px; `scroll-padding-top` as fallback).

### Brutalist Minimalist HUD Styling

- Hard edges: **no border-radius** (except 1-2px on tiny indicators).
- 1px hairline borders in `desert/30`; corner brackets on panels instead of full shadows.
- Mono metadata labels like `// SECTION 03 — TRACKS`, coordinate readouts, status dots.
- Grid-aligned layouts, generous negative space, numbered sections.
- Motion is restrained: opacity/translate reveals, blinking cursor, slow scan lines. No bouncy easing.
- Spice orange (Atreides cyan on Caladan) is the *only* saturated color — reserve it for things the user should act on.

### Phones (verified at 320 / 360 / 390 / 430 px)

- No horizontal overflow at any width down to 320 px (iPhone SE). A fixed element stretching wider than the screen is a symptom: find the in-flow element that widens the page.
- Long single words in display type are the usual culprit ("ORNITHOPTER"): track titles scale with the viewport below `md` (`clamp(1.25rem,6.4vw,1.7rem)`, `overflow-wrap:anywhere`) and grid items get `min-w-0`.
- Hero is compacted below `md` so the fact Ticker shows on the first screen; its two CTAs share a row (`Button fluid`: full-width, tighter tracking, no arrow below `sm`; one column below 360 px).
- Thumper console on phones: button beside the readouts (`grid-cols-[6.5rem_1fr]`), short seismograph, tick marks instead of level labels (labels from `sm`), so the dunes above stay open for the worm. Tapping works (`touch-none` on the button; pointer events).
- Below 360 px the nav drops the `//2026` tag and tightens spacing; the Thumper header drops the "Seismic" word.
- Hover-only affordances (track card arrows) are hidden below `md`.

## Performance Rules

1. **Mobile fallback:** `useDeviceTier` detects small screens / coarse pointers / low `hardwareConcurrency` → render a reduced scene (half the terrain segments, half the spice/rain particles, fewer dust/plume/sand instances) — but never a lower resolution. If WebGL is unavailable or `prefers-reduced-motion` is set, render `StaticBackdrop` (CSS gradients) instead of the canvas.
2. **Lazy loading:** three.js / R3F code lives only in `components/three/*` and is imported via `React.lazy`. Don't import `three` from section components.
3. **DPR:** `dpr={[1.5, 2]}` with `antialias: true` on every tier. Rendering phones at 1× and upscaling made the ornithopter wings and worm plates jagged; save mobile budget on counts, not pixels. There is no `EffectComposer` — if post-processing is ever added, give it `multisampling={4}` or it drops the MSAA.
4. **No per-frame allocations** in `useFrame` — reuse vectors/arrays (scratch objects via `useState(factory)` / refs).
5. **Instancing** for repeated geometry (worm plates, teeth).
6. **Geometry in shaders:** dune displacement and particle drift are computed on the GPU (vertex shaders) where practical.
7. Planet morph: shader branches are gated on the uniform `uCaladanMix` (uniform control flow, so `fwidth` stays valid); sand shading is skipped at mix 1 and the worm group is hidden under the sea.
8. Pause rendering when the tab is hidden (`frameloop` toggled via `visibilitychange`).
9. Fonts loaded with `display=swap` + `preconnect`.
