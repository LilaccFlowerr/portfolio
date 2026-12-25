/**
 * Everything about you lives here. Only the GitHub links and dither-sdk are
 * real; the rest is placeholder copy to replace.
 */
export const GITHUB = 'https://github.com/LilaccFlowerr'

export type Visual = 'moire' | 'galaxy' | 'contours' | 'tunnel' | 'ridgelines'

export interface Case {
  id: string
  name: string
  hook: string
  motive: string
  method: string
  verdict: string
  stamp: 'Open' | 'Solved' | 'Cold case'
  exhibit: string
  visual: Visual
  href?: string
}

export const CASES: Case[] = [
  {
    id: '001',
    name: 'dither-sdk',
    hook: 'Every gradient in the city went missing overnight. Only dots were left.',
    motive: 'Smooth was getting boring.',
    method: 'SolidJS, WebGL, TypeScript',
    verdict: 'A component library that dithers everything it touches, this page included.',
    stamp: 'Open',
    exhibit: 'Interference pattern, lifted from the scene',
    visual: 'moire',
    href: 'https://github.com/Mvkweb/dither-sdk',
  },
  {
    id: '002',
    name: 'Night tram',
    hook: 'The last tram left at 00:41. Three witnesses say it never arrived.',
    motive: 'Missed it once too often.',
    method: 'TypeScript, open transit data',
    verdict: 'A tiny departure board that tells you when to start running.',
    stamp: 'Solved',
    exhibit: 'Tunnel below platform 2',
    visual: 'tunnel',
  },
  {
    id: '003',
    name: 'Hush',
    hook: 'A neighbour reported a noise. Then reported the lack of it.',
    motive: 'Focus, or something close to it.',
    method: 'Web Audio, Canvas',
    verdict: 'A sound mixer where every slider is a kind of weather.',
    stamp: 'Solved',
    exhibit: 'Recording of an empty street',
    visual: 'ridgelines',
  },
  {
    id: '004',
    name: 'Paperweight',
    hook: 'Four hundred notes, one desk, and nobody willing to confess to any of them.',
    motive: 'Too many tabs called "todo".',
    method: 'SQLite, Rust',
    verdict: 'Notes that sink to the bottom when you stop opening them.',
    stamp: 'Cold case',
    exhibit: 'Survey map found under the desk',
    visual: 'contours',
  },
  {
    id: '005',
    name: 'Small hours',
    hook: 'Somebody has been stealing the time between two and four.',
    motive: 'Suspect and victim are the same person.',
    method: 'Luau, questionable maths',
    verdict: 'A small game about staying awake. It is winning.',
    stamp: 'Open',
    exhibit: 'View from the roof, 03:12',
    visual: 'galaxy',
  },
]

/** Rows of the fastfetch card. Theme and local time are filled in live. */
export const FETCH: [label: string, value: string][] = [
  ['OS', 'Human, rolling release'],
  ['Host', 'Desk by the window'],
  ['Kernel', 'Caffeine 3.0'],
  ['Shell', 'Black hoodie'],
  ['Packages', '14 finished, 63 "almost"'],
  ['Languages', 'TypeScript, GLSL, Rust, Luau'],
  ['Memory', '3 songs on repeat / 16 GiB'],
]

export const SIGHTINGS = [
  { when: '02:14', what: 'Seen pushing to dither-sdk', note: 'Commit message read "ok now it works".' },
  { when: '01:37', what: 'Opened an issue against themselves', note: 'Closed it four minutes later.' },
  { when: '23:58', what: 'Renamed one variable, twice', note: 'Went back to the first name.' },
]

/** Placeholder activity: a stable year of fake commits, busier at weekends. */
export const ACTIVITY = Array.from({ length: 371 }, (_, i) => {
  const date = new Date(Date.now() - (370 - i) * 86_400_000)
  const roll = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1
  const wave = 0.5 + 0.5 * Math.sin(i / 19)
  const weekend = date.getUTCDay() % 6 === 0 ? 1.5 : 1
  return {
    date: date.toISOString().slice(0, 10),
    value: roll < 0.3 ? 0 : Math.round(roll * wave * weekend * 11),
  }
})
