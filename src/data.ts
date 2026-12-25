/**
 * Everything about you lives here. Only the GitHub links and dither-sdk are
 * real; the rest is placeholder copy to replace.
 */
export const GITHUB = 'https://github.com/LilaccFlowerr'

/** The object on the table for each case. Shaders live in shaders/evidence.ts. */
export type Exhibit = 'bayer' | 'tram' | 'radio' | 'weight' | 'handheld'

export interface Case {
  id: string
  name: string
  hook: string
  motive: string
  method: string
  verdict: string
  stamp: 'Open' | 'Solved' | 'Cold case'
  exhibit: Exhibit
  caption: string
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
    exhibit: 'bayer',
    caption: 'The murder weapon: a 4 by 4 Bayer matrix',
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
    exhibit: 'tram',
    caption: 'Scale model, headlights still on',
  },
  {
    id: '003',
    name: 'Hush',
    hook: 'A neighbour reported a noise. Then reported the lack of it.',
    motive: 'Focus, or something close to it.',
    method: 'Web Audio, Canvas',
    verdict: 'A sound mixer where every slider is a kind of weather.',
    stamp: 'Solved',
    exhibit: 'radio',
    caption: 'Radio, tuned to nothing in particular',
  },
  {
    id: '004',
    name: 'Paperweight',
    hook: 'Four hundred notes, one desk, and nobody willing to confess to any of them.',
    motive: 'Too many tabs called "todo".',
    method: 'SQLite, Rust',
    verdict: 'Notes that sink to the bottom when you stop opening them.',
    stamp: 'Cold case',
    exhibit: 'weight',
    caption: 'Glass paperweight, found on top of everything',
  },
  {
    id: '005',
    name: 'Small hours',
    hook: 'Somebody has been stealing the time between two and four.',
    motive: 'Suspect and victim are the same person.',
    method: 'Luau, questionable maths',
    verdict: 'A small game about staying awake. It is winning.',
    stamp: 'Open',
    exhibit: 'handheld',
    caption: 'Handheld, still running when we got there',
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

/** The interrogation. The last question unlocks once the others are asked. */
export const QUESTIONS: { ask: string; answer: string; wary?: boolean }[] = [
  {
    ask: 'What do you do?',
    answer:
      'I make interfaces that look like they were printed at three in the morning. Small tools, loud type, shaders that have no business running in a browser.',
  },
  {
    ask: 'Why all the dots?',
    answer:
      'Smooth gradients have an alibi for everything. Dots are honest: up close you can see exactly how the trick works, and it still works.',
  },
  {
    ask: 'Where were you at 3 am?',
    answer: 'At my desk. Alone. The commit history will confirm it, in more detail than I would like.',
    wary: true,
  },
  {
    ask: 'What are you looking for?',
    answer: 'Odd projects, good people, and whoever keeps renaming my variables. Leave a tip on GitHub.',
  },
  {
    ask: 'So who is the cat?',
    answer: 'What cat.',
    wary: true,
  },
]

export const SIGHTINGS = [
  { when: '02:14', what: 'Seen pushing to dither-sdk', note: 'Commit message read "ok now it works".' },
  { when: '01:37', what: 'Opened an issue against themselves', note: 'Closed it four minutes later.' },
  { when: '23:58', what: 'Renamed one variable, twice', note: 'Went back to the first name.' },
]
