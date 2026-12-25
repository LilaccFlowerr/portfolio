/** The copy. Project facts come from the repositories' own READMEs. */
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
    name: 'Nebula',
    hook: 'My own Hyprland desktop, made from scratch.',
    motive: 'A bar with three islands, a launcher, a lockscreen, widgets and notifications.',
    method: 'Quickshell, QML',
    verdict: 'Still working on it.',
    stamp: 'Open',
    exhibit: 'weight',
    caption: 'A glass ball. Closest thing to a nebula I had.',
    href: 'https://github.com/LilaccFlowerr/Nebula',
  },
  {
    id: '002',
    name: 'tapes-deck',
    hook: 'Switch between your dotfile setups with one click.',
    motive: 'Browse setups and install new ones from a git repo. It is an app for tapes by kismo.',
    method: 'Rust, Slint',
    verdict: 'Out on GitHub.',
    stamp: 'Solved',
    exhibit: 'handheld',
    caption: 'Something with buttons, for the app with buttons.',
    href: 'https://github.com/LilaccFlowerr/tapes-deck',
  },
  {
    id: '003',
    name: 'dither-slint',
    hook: 'Dithered UI components for Slint.',
    motive: 'Based on the dither work of Mvkweb, who let me do this.',
    method: 'Rust, Slint',
    verdict: 'Work in progress, more components coming.',
    stamp: 'Open',
    exhibit: 'bayer',
    caption: 'A 4 by 4 Bayer matrix, the thing behind the dots.',
    href: 'https://github.com/LilaccFlowerr/dither-slint',
  },
  {
    id: '004',
    name: 'Mira',
    hook: 'My own desktop player for Spotify.',
    motive: 'It uses your own Spotify developer app and needs Premium. There is an Android version too.',
    method: 'Qt 6, QML',
    verdict: 'Nine colour themes, light and dark.',
    stamp: 'Solved',
    exhibit: 'radio',
    caption: 'A radio, for the music one.',
    href: 'https://github.com/LilaccFlowerr/Mira-player',
  },
  {
    id: '005',
    name: 'GloamOS',
    hook: 'A custom Arch ISO I am building.',
    motive: 'The goal: the CachyOS kernel, an easy install and a game mode.',
    method: 'archiso, Shell',
    verdict: 'Only the base works so far.',
    stamp: 'Open',
    exhibit: 'tram',
    caption: 'A tram. Going somewhere, slowly.',
    href: 'https://github.com/LilaccFlowerr/GloamOS',
  },
]

/** Rows of the fastfetch card. Theme and local time are filled in live. */
export const FETCH: [label: string, value: string][] = [
  ['OS', 'Arch Linux'],
  ['Doing', 'CS student'],
  ['Likes', 'Quickshell, animations'],
  ['Writes', 'QML, Rust, TypeScript, Kotlin'],
]

/** The questions. The last one unlocks once the others are asked. */
export const QUESTIONS: { ask: string; answer: string; wary?: boolean }[] = [
  { ask: 'What do you do?', answer: 'I study CS, and on the side I make Linux desktop stuff: shells and small apps.' },
  { ask: 'Why all the dots?', answer: 'I like how dithering looks. So much that I made a component library for it.' },
  { ask: 'Where were you at 3 am?', answer: 'Probably still fiddling with one animation.', wary: true },
  { ask: 'Can I use your stuff?', answer: 'Sure, it is all on GitHub. Tell me if something breaks.' },
  { ask: 'Anything else?', answer: 'Meow meow meow.' },
]

export const SIGHTINGS = [
  { when: '02:14', what: 'Seen pushing to dither-sdk', note: 'Commit message read "ok now it works".' },
  { when: '01:37', what: 'Opened an issue against themselves', note: 'Closed it four minutes later.' },
  { when: '23:58', what: 'Renamed one variable, twice', note: 'Went back to the first name.' },
]

/**
 * Every public repository, for the Commissions list. Taken from GitHub on
 * 25 December 2026; descriptions are the repositories' own.
 */
export interface Repo {
  name: string
  method?: string
  seen: string
  statement?: string
}

export const COMMISSIONS: { group: string; repos: Repo[] }[] = [
  {
    group: 'Shells and systems',
    repos: [
      { name: 'Dither-Dots', seen: 'Nov 2026', statement: 'A quickshell based on dither' },
      { name: 'Nebula', method: 'QML', seen: 'Nov 2026', statement: 'A Hyprland desktop made from scratch, with a Quickshell shell.' },
      { name: 'GloamOS', method: 'Shell', seen: 'Nov 2026', statement: 'A custom Arch-based ISO. Only the base so far.' },
      { name: 'Nebula-shell', method: 'QML', seen: 'Jul 2026', statement: 'very WIP shell of mine' },
    ],
  },
  {
    group: 'Apps',
    repos: [
      { name: 'tapes-deck', method: 'Slint', seen: 'Dec 2026', statement: 'A GUI for tapes by kismo: switch between dotfile setups.' },
      { name: 'Auralis', method: 'Kotlin', seen: 'Nov 2026' },
      { name: 'Mira-player', method: 'QML', seen: 'Oct 2026', statement: 'This is my personal spotify thing <3' },
      { name: 'Mira-Android', method: 'Kotlin', seen: 'Oct 2026', statement: 'The Android version of Mira.' },
    ],
  },
  {
    group: 'Interfaces',
    repos: [
      { name: 'portfolio', method: 'TypeScript', seen: 'Dec 2026', statement: 'This website.' },
      { name: 'dither-slint', method: 'Rust', seen: 'Dec 2026', statement: 'Dithered UI components for Slint.' },
    ],
  },
  {
    group: 'Forks',
    repos: [
      { name: 'faugus-launcher-with-gui', seen: 'Dec 2026', statement: 'A simple and lightweight app for running Windows games using UMU-Launcher' },
      { name: 'madewithslint', seen: 'Dec 2026', statement: 'This is the website repo listing awesome applications built with Slint' },
      { name: 'featured-tapes', method: 'Shell', seen: 'Nov 2026', statement: 'A Hand-picked selection of tapes ( rices, dotfiles etc )' },
      { name: 'vizr-fork', seen: 'Oct 2026', statement: 'Audio-reactive particle visualizer for the terminal, rendered as braille dots.' },
      { name: 'caelestia-shell', method: 'QML', seen: 'Jul 2026', statement: '‼️ No waybar here ‼️' },
    ],
  },
]
