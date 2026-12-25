import { createSignal } from 'solid-js'

const TAU = Math.PI * 2

/**
 * Drag to turn something around its axis, with a bit of weight to it.
 * `home` makes it settle facing front again.
 */
export const createTurn = (options: { home?: boolean } = {}) => {
  const [angle, setAngle] = createSignal(0)
  const [held, setHeld] = createSignal(false)
  let target = 0
  let speed = 0
  let last = 0
  let lastTime = 0
  let travelled = 0

  const settle = (to: number) => (options.home ? Math.round(to / TAU) * TAU : to)

  const down = (event: PointerEvent & { currentTarget: HTMLElement }) => {
    if (event.button !== 0) return
    event.currentTarget.setPointerCapture(event.pointerId)
    last = event.clientX
    lastTime = event.timeStamp
    speed = travelled = 0
    setHeld(true)
  }
  const move = (event: PointerEvent) => {
    if (!held()) return
    const by = (event.clientX - last) * 0.011
    const seconds = Math.max(0.001, (event.timeStamp - lastTime) / 1000)
    last = event.clientX
    lastTime = event.timeStamp
    travelled += Math.abs(by)
    speed = speed * 0.6 + (by / seconds) * 0.4
    target = angle() + by
    setAngle(target)
  }
  const up = (event: PointerEvent) => {
    if (!held()) return
    setHeld(false)
    const throwBy = event.timeStamp - lastTime > 80 ? 0 : speed * 0.35
    target = settle(angle() + throwBy)
  }

  return {
    angle,
    held,
    /** Whether the last press was a drag, so a click handler can ignore it. */
    dragged: () => travelled > 0.05,
    /** Turn by an amount from a key or a click. */
    by: (amount: number) => {
      target = settle(target + amount)
    },
    /** Call once per frame. A delta of 0 (reduced motion) jumps to the end. */
    step: (delta: number) => {
      if (held()) return
      setAngle(angle() + (target - angle()) * (delta === 0 ? 1 : 1 - Math.exp(-delta * 2.8)))
    },
    bind: { onPointerDown: down, onPointerMove: move, onPointerUp: up, onPointerCancel: up },
  }
}
