import { createSignal } from 'solid-js'

export type Shift = 'night' | 'morning'

const [shift, setShiftSignal] = createSignal<Shift>(
  document.documentElement.classList.contains('dark') ? 'night' : 'morning',
)
export { shift }

/** 1 in the morning, 0 at night: shaders use it to swap light for ink. */
export const flip = () => (shift() === 'morning' ? 1 : 0)

const apply = (next: Shift) => {
  document.documentElement.classList.toggle('dark', next === 'night')
  setShiftSignal(next)
  try {
    localStorage.setItem('shift', next)
  } catch {
    // Private mode: the choice just won't be remembered.
  }
}

/** Swap night and morning with a plain, slow crossfade (timed in index.css). */
export const toggleShift = () => {
  const next: Shift = shift() === 'night' ? 'morning' : 'night'
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches
  if (still || !document.startViewTransition) apply(next)
  else document.startViewTransition(() => apply(next))
}
