import { createSignal, onCleanup, onMount } from 'solid-js'

/** Pointer position from -1 to 1 on both axes, y up. Stays 0 on touch. */
export const createPointer = () => {
  const [pointer, setPointer] = createSignal<readonly [number, number]>([0, 0])
  onMount(() => {
    const move = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return
      setPointer([(event.clientX / innerWidth) * 2 - 1, 1 - (event.clientY / innerHeight) * 2])
    }
    addEventListener('pointermove', move, { passive: true })
    onCleanup(() => removeEventListener('pointermove', move))
  })
  return pointer
}
