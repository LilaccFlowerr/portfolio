import { createSignal } from 'solid-js'
import { BAYER_4 } from '@/lib/dither'

export type Shift = 'night' | 'morning'

const [shift, setShiftSignal] = createSignal<Shift>(
  document.documentElement.classList.contains('dark') ? 'night' : 'morning',
)
export { shift }

/** 1 in the morning, 0 at night: shaders use it to swap light for ink. */
export const flip = () => (shift() === 'morning' ? 1 : 0)

const CELL = 6

/** One mask per Bayer step, from almost empty to solid. */
const frames = () =>
  Array.from({ length: 17 }, (_, step) => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = CELL * 4
    const context = canvas.getContext('2d')!
    BAYER_4.ranks.forEach((rank, i) => {
      if (rank < step) context.fillRect((i % 4) * CELL, Math.floor(i / 4) * CELL, CELL, CELL)
    })
    return `url(${canvas.toDataURL()})`
  })
let masks: string[] | undefined

const apply = (next: Shift) => {
  document.documentElement.classList.toggle('dark', next === 'night')
  setShiftSignal(next)
  try {
    localStorage.setItem('shift', next)
  } catch {
    // Private mode: the choice just won't be remembered.
  }
}

/** Swap night and morning; the old page dissolves dot by dot. */
export const toggleShift = () => {
  const next: Shift = shift() === 'night' ? 'morning' : 'night'
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches
  if (still || !document.startViewTransition) {
    apply(next)
    return
  }
  masks ??= frames()
  const images = masks
  const transition = document.startViewTransition(() => apply(next))
  transition.ready
    .then(() => {
      document.documentElement.animate(
        { maskImage: images },
        { duration: 620, easing: 'linear', fill: 'both', pseudoElement: '::view-transition-new(root)' },
      )
    })
    .catch(() => {})
}
