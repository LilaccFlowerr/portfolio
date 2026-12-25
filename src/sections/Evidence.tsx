import { createEffect, createSignal } from 'solid-js'
import { createFrameLoop, DitherShader } from '@/lib/dither'
import type { Exhibit } from '../data'
import { EVIDENCE } from '../shaders/evidence'
import { flip } from '../theme'
import { createTurn } from '../turn'

const FRONT = -0.55

/** An object under a lamp. The pointer moves the lamp, dragging turns the object. */
export const Evidence = (props: { exhibit: Exhibit; label: string; cell?: number; onTurn?: (angle: number) => void }) => {
  const [stage, setStage] = createSignal<HTMLElement>()
  const [lamp, setLamp] = createSignal<readonly [number, number]>([-0.5, 0.2])
  const [develop, setDevelop] = createSignal(0)
  const [sway, setSway] = createSignal(0)
  const turn = createTurn()
  createEffect(() => props.onTurn?.(turn.angle()))
  let aim: readonly [number, number] | null = null

  createFrameLoop(
    (time, delta) => {
      turn.step(delta)
      if (delta === 0) {
        setDevelop(1)
        return
      }
      setDevelop(Math.min(1, develop() + delta / 1.3))
      setSway(Math.sin(time * 0.4) * 0.16)
      const [x, y] = aim ?? [Math.sin(time * 0.5) * 0.6, 0.2]
      const ease = 1 - Math.exp(-delta * 5)
      setLamp([lamp()[0] + (x - lamp()[0]) * ease, lamp()[1] + (y - lamp()[1]) * ease])
    },
    { target: stage },
  )

  const point = (event: PointerEvent & { currentTarget: HTMLElement }) => {
    const box = event.currentTarget.getBoundingClientRect()
    aim = [
      ((event.clientX - box.left) / box.width) * 2 - 1,
      1 - ((event.clientY - box.top) / box.height) * 2,
    ]
    turn.bind.onPointerMove(event)
  }
  const degrees = () => {
    const whole = Math.round((turn.angle() * 180) / Math.PI) % 360
    return whole < 0 ? whole + 360 : whole
  }

  return (
    <div
      class="evidence"
      ref={setStage}
      role="slider"
      tabindex="0"
      aria-label={`Turn the evidence: ${props.label}`}
      aria-valuemin={0}
      aria-valuemax={359}
      aria-valuenow={degrees()}
      aria-valuetext={`${degrees()} degrees`}
      data-held={turn.held()}
      {...turn.bind}
      onPointerMove={point}
      onPointerLeave={() => (aim = null)}
      onKeyDown={(event) => {
        const way = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[event.key]
        if (!way) return
        event.preventDefault()
        turn.by(way * 0.35)
        if (matchMedia('(prefers-reduced-motion: reduce)').matches) turn.step(0)
      }}
    >
      <DitherShader
        class="evidence-art"
        field={EVIDENCE[props.exhibit]}
        matrix="bayer8"
        cell={props.cell ?? 2}
        palette={['--d0', '--d1', '--d2', '--d3']}
        uniforms={{ turn: FRONT + turn.angle() + sway(), lamp: lamp(), develop: develop(), flip: flip() }}
      />
    </div>
  )
}
