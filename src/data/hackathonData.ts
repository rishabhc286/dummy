// Mirrors HACKATHON_DETAILS.md exactly. Update the Markdown first, then this file.

export type TrackIcon = 'sparkles' | 'shield' | 'plane' | 'compass'

export interface Track {
  number: string
  code: string
  name: string
  icon: TrackIcon
  tagline: string
  description: string
}

export interface ScheduleItem {
  time: string
  title: string
  location: string
  highlight?: boolean
}

export interface ScheduleDay {
  label: string
  date: string
  items: ScheduleItem[]
}

export interface Prize {
  place: string
  title?: string
  amount: number
  amountLabel: string
  perks: string
}

export interface SponsorTier {
  tier: 'Emperor' | 'Great Houses' | 'Fremen'
  sponsors: string[]
}

export interface Faq {
  question: string
  answer: string
}

export interface Cta {
  label: string
  href: string
}

export const event = {
  name: 'ARRAKIS HACK // 2026',
  shortName: 'ARRAKIS HACK',
  year: '2026',
  edition: '3rd Annual',
  tagline: 'He who controls the code controls the universe.',
  subTagline: '36 hours. One desert. Build what the spice reveals.',
  dates: 'March 14 – 15, 2026',
  duration: '36 Hours',
  start: 'Saturday, March 14, 2026 — 09:00 MST',
  end: 'Sunday, March 15, 2026 — 21:00 MST',
  startISO: '2026-03-14T09:00:00-07:00',
  venue: 'The Sietch — Desert Innovation Center',
  address: '1200 Dune Ridge Parkway, Tucson, AZ 85701, USA',
  coordinates: '32.2226° N, 110.9747° W',
  timeZone: 'America/Phoenix',
  timeZoneLabel: 'MST',
  format: 'In-person (hybrid judging stream)',
  expectedHackers: '600+',
  teamSize: '1 – 4 members',
  entryFee: 'Free',
} as const

export const about = {
  body:
    'ARRAKIS HACK is a 36-hour build sprint set deep in the Sonoran desert. Six hundred engineers, designers and researchers gather at The Sietch to prototype systems that survive harsh environments — scarce compute, hostile networks, and limited resources. Meals, water (lots of it), sleeping pods and mentorship are provided. All you need is a laptop and the will to walk without rhythm.',
  stats: [
    { value: '36', label: 'Hours of building' },
    { value: '600+', label: 'Hackers' },
    { value: '$50,000', label: 'Prize pool' },
    { value: '4', label: 'Tracks' },
    { value: '40+', label: 'Mentors' },
  ],
} as const

export const registration = {
  opens: 'December 1, 2025',
  deadline: 'February 20, 2026 — 23:59 MST',
  acceptance: 'February 27, 2026',
  primaryCta: { label: 'Register Now', href: 'https://arrakishack.dev/register' } as Cta,
  secondaryCta: { label: 'Become a Sponsor', href: 'https://arrakishack.dev/sponsor' } as Cta,
  tertiaryCta: { label: 'Join the Discord', href: 'https://discord.gg/arrakishack' } as Cta,
  mentorCta: { label: 'Apply as Mentor', href: 'https://arrakishack.dev/mentor' } as Cta,
  navCta: { label: 'Register // Initiate', href: 'https://arrakishack.dev/register' } as Cta,
  /** Hero "Countdown to Ignition" target (event start). */
  ignitionISO: '2026-03-14T09:00:00-07:00',
}

/** Hero ticker: a mono HUD crawl along the bottom of the Hero. */
export const ticker = [
  'March 14 – 15, 2026',
  '36 Hours',
  '600+ Hackers',
  '$50,000 Prize pool',
  '4 Tracks',
  '40+ Mentors',
  'Free entry',
  'Meals & sleeping pods',
  'The Sietch, Tucson AZ',
  '32.2226° N, 110.9747° W',
]

/** Interlude: the tagline scrolls sideways across the desert. */
export const interlude = {
  kicker: 'Transmission from the deep desert',
  line: event.tagline,
  /** Words set in the accent color (matched without punctuation, case-insensitive). */
  lit: ['code', 'universe'],
  badgeRing: '36 hours · one desert · arrakis hack 2026 · ',
  badgeCenter: '36H',
}

/** Thumper: thump the sand in rhythm to call the worm. */
export const thumper = {
  label: 'Field test',
  heading: 'Plant the thumper.',
  body: 'The Fremen call the worm with rhythm. Thump the sand, keep a steady beat, and watch the dunes for an answer.',
  button: 'Thump',
  hint: 'Click, tap or press Space. Keep the rhythm.',
  levels: ['Still sand', 'Faint tremor', 'Rhythm carries', 'Something stirs', 'Worm sign'],
  answerArrakis: 'Worm sign! Shai-Hulud answers. Watch the dunes.',
  answerCaladan: 'No worms beneath this sea. The storm answers instead.',
  answerStatic: 'The sand heard you. Turn on motion and WebGL to see what answered.',
}

export interface Phase {
  number: string
  step: string
  title: string
  body: string
  facts: string[]
}

export const phases: Phase[] = [
  {
    number: '01',
    step: 'Register',
    title: 'Enlist',
    body: 'Sign up free before the deadline. Go solo or bring a crew of up to four — no team? Find one at the Day 1 mixer.',
    facts: ['Free entry', 'Teams of 1 – 4', 'Deadline February 20, 2026'],
  },
  {
    number: '02',
    step: 'Build',
    title: 'Survive',
    body: 'Thirty hours of pure hacking from Saturday 11:00 to Sunday 17:00. Mentors, workshops, a hardware lab and unlimited water keep you alive.',
    facts: ['40+ mentors', 'Hardware lab', 'Meals & sleeping pods'],
  },
  {
    number: '03',
    step: 'Pitch',
    title: 'Ascend',
    body: 'Demo to the judges at the expo, make the finalist round, and take your share of the $50,000 prize pool on the Grand Amphitheater stage.',
    facts: ['Expo & judging 17:30', 'Finalist demos 19:30', 'Awards 20:30'],
  },
]

export const tracks: Track[] = [
  {
    number: '01',
    code: 'TRK-01',
    name: 'Spice & AI',
    icon: 'sparkles',
    tagline: 'Machine learning that sees further.',
    description:
      'Build prescient models, agents and data pipelines that turn raw signal into foresight — forecasting, generative tools, and AI that runs lean on scarce compute.',
  },
  {
    number: '02',
    code: 'TRK-02',
    name: 'Stillsuit Security',
    icon: 'shield',
    tagline: 'Nothing escapes the suit.',
    description:
      'Harden systems against hostile networks: privacy tooling, zero-trust auth, threat detection and cryptography that wastes no drop of data.',
  },
  {
    number: '03',
    code: 'TRK-03',
    name: 'Ornithopter Systems',
    icon: 'plane',
    tagline: 'Hardware, robotics and IoT built to fly through sandstorms.',
    description:
      'Drones, embedded firmware, edge sensors and real-time systems that operate where the cloud cannot reach.',
  },
  {
    number: '04',
    code: 'TRK-04',
    name: 'Open Innovation',
    icon: 'compass',
    tagline: 'Walk without rhythm.',
    description:
      'Any idea, any stack — climate, health, education, tools for builders. If it makes the desert more livable, it belongs here.',
  },
]

export const schedule: ScheduleDay[] = [
  {
    label: 'Day 1',
    date: 'Saturday, March 14, 2026',
    items: [
      { time: '08:00', title: 'Check-in & Breakfast', location: 'Main Hall' },
      { time: '09:00', title: 'Opening Ceremony', location: 'Grand Amphitheater' },
      { time: '10:00', title: 'Team Formation Mixer', location: 'Atrium' },
      { time: '11:00', title: 'Hacking Begins', location: 'All Zones', highlight: true },
      { time: '12:30', title: 'Lunch', location: 'Mess Hall' },
      { time: '14:00', title: 'Workshop: LLM Agents on a Budget', location: 'Workshop Room A' },
      { time: '16:00', title: 'Workshop: Secure by Design', location: 'Workshop Room B' },
      { time: '19:00', title: 'Dinner', location: 'Mess Hall' },
      { time: '21:00', title: 'Sandworm Riding (Mini-game Tournament)', location: 'Atrium' },
      { time: '00:00', title: 'Midnight Spice Snacks', location: 'Main Hall' },
    ],
  },
  {
    label: 'Day 2',
    date: 'Sunday, March 15, 2026',
    items: [
      { time: '03:00', title: 'Stargazing Break', location: 'Rooftop Deck' },
      { time: '08:00', title: 'Breakfast', location: 'Mess Hall' },
      { time: '11:00', title: 'Mentor Office Hours (Final Round)', location: 'All Zones' },
      { time: '13:00', title: 'Lunch', location: 'Mess Hall' },
      { time: '15:00', title: 'Mid-Event Check-In', location: 'Main Hall' },
      { time: '17:00', title: 'Hacking Ends — Submissions Due', location: 'Devpost', highlight: true },
      { time: '17:30', title: 'Expo & Judging', location: 'Main Hall' },
      { time: '19:30', title: 'Finalist Demos', location: 'Grand Amphitheater' },
      { time: '20:30', title: 'Awards & Closing Ceremony', location: 'Grand Amphitheater' },
    ],
  },
]

export const scheduleNote =
  'Hacking officially runs 11:00 Sat → 17:00 Sun. The 36-hour event window covers 09:00 Sat → 21:00 Sun.'

export const prizePool = {
  total: 50000,
  totalLabel: '$50,000',
  prizes: [
    { place: 'Grand Prize', title: 'Kwisatz Haderach', amount: 15000, amountLabel: '$15,000', perks: 'Incubator fast-track interview + trophy' },
    { place: '2nd Place', title: 'Mentat', amount: 8000, amountLabel: '$8,000', perks: 'Cloud credits ($5k)' },
    { place: '3rd Place', title: 'Sardaukar', amount: 5000, amountLabel: '$5,000', perks: 'Hardware kits for team' },
    { place: 'Track Winners (×4)', amount: 12000, amountLabel: '$3,000 each ($12,000)', perks: 'Sponsor mentorship session' },
    { place: 'Best Beginner Hack', amount: 2500, amountLabel: '$2,500', perks: 'Conference tickets' },
    { place: 'Best Design', title: 'Water of Life', amount: 2500, amountLabel: '$2,500', perks: 'Design tool licenses' },
    { place: "People's Choice", amount: 2000, amountLabel: '$2,000', perks: 'Swag crate' },
    { place: 'Sponsor Special Prizes', amount: 3000, amountLabel: '$3,000', perks: 'Varies by sponsor' },
  ] as Prize[],
}

export const sponsors: SponsorTier[] = [
  { tier: 'Emperor', sponsors: ['Corrino Cloud', 'Padishah Compute'] },
  {
    tier: 'Great Houses',
    sponsors: ['House Atreides Labs', 'Harkonnen Dynamics', 'Ixian Robotics', 'Spacing Guild Networks'],
  },
  {
    tier: 'Fremen',
    sponsors: [
      'Sietch Tabr Coffee Co.',
      'Stilltent Hardware',
      'Crysknife Devtools',
      'Thumper Analytics',
      'Mentat Academy',
      'Water Seller Hosting',
    ],
  },
]

export const faqs: Faq[] = [
  {
    question: 'Who can participate?',
    answer:
      'Any student or professional aged 18+. Beginners are welcome — we run a dedicated onboarding workshop and beginner prize.',
  },
  {
    question: 'How much does it cost?',
    answer: 'Nothing. Registration, meals, drinks, swag and sleeping space are all free.',
  },
  {
    question: 'What should I bring?',
    answer:
      'Laptop, charger, government ID, a refillable water bottle, toiletries and something warm — desert nights get cold.',
  },
  {
    question: 'Do I need a team?',
    answer: 'No. Teams are 1–4 people. You can form a team at the Team Formation Mixer on Day 1.',
  },
  {
    question: 'Can I start my project early?',
    answer: 'No. All code must be written during the event. You may plan ideas and designs beforehand.',
  },
  {
    question: 'Will there be hardware available?',
    answer:
      'Yes. The Ornithopter Systems hardware lab offers microcontrollers, sensors and drones on a check-out basis.',
  },
  {
    question: 'Is travel reimbursed?',
    answer: 'Limited travel stipends (up to $300) are available. Apply during registration.',
  },
]

export const contact = {
  organizer: 'The Fremen Collective',
  email: 'hello@arrakishack.dev',
  sponsorEmail: 'sponsors@arrakishack.dev',
  phone: '+1 (520) 555-0136',
  socials: [
    { label: 'Discord', href: 'https://discord.gg/arrakishack' },
    { label: 'X / Twitter', href: 'https://x.com/arrakishack' },
    { label: 'Instagram', href: 'https://instagram.com/arrakishack' },
    { label: 'GitHub', href: 'https://github.com/arrakishack' },
  ],
  codeOfConduct: 'https://arrakishack.dev/conduct',
}

/** CC-BY-4.0 attribution for the 3D models — required by the license, shown in the footer. */
/** Nav planet toggle (see "Planetary Themes" in HACKATHON_DETAILS.md). */
export const planets = {
  arrakis: { label: 'Arrakis // Day', name: 'Arrakis', look: 'Golden desert, spice-orange accents' },
  caladan: { label: 'Caladan // Night', name: 'Caladan', look: 'Stormy House Atreides ocean, Atreides-cyan accents' },
} as const

export const modelCredits = [
  {
    title: 'Dune Sandworm',
    author: 'solodovnykov',
    href: 'https://sketchfab.com/3d-models/dune-sandworm-9f214d9ec26044e6aae75ff105c83989',
    license: 'CC-BY-4.0',
    licenseHref: 'https://creativecommons.org/licenses/by/4.0/',
  },
  {
    title: 'Harkonnen Ornithopter Model (Base Blocking)',
    author: 'Albert Luong',
    href: 'https://sketchfab.com/3d-models/harkonnen-ornithopter-model-base-blocking-4da8588a0a3f48138c842440ee848a7f',
    license: 'CC-BY-4.0',
    licenseHref: 'https://creativecommons.org/licenses/by/4.0/',
  },
]

export const navLinks = [
  { id: 'about', label: 'About' },
  { id: 'tracks', label: 'Tracks' },
  { id: 'schedule', label: 'Schedule' },
  { id: 'prizes', label: 'Prizes' },
  { id: 'sponsors', label: 'Sponsors' },
  { id: 'faq', label: 'FAQ' },
]
