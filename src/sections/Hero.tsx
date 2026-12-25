import { createSignal, onMount } from 'solid-js'
import { createFrameLoop, DitherShader } from '@/lib/dither'
import { GITHUB } from '../data'
import { createPointer } from '../pointer'
import { WATCH_FIELD } from '../shaders/watch'
import { flip, shift } from '../theme'
import { createTurn } from '../turn'

const TAU = Math.PI * 2
type V3 = readonly [number, number, number]

const angles = (): V3 => {
  const now = new Date()
  const s = now.getSeconds()
  const m = now.getMinutes() + s / 60
  return [(((now.getHours() % 12) + m / 60) / 12) * TAU, (m / 60) * TAU, (s / 60) * TAU]
}

export const Hero = () => {
  const [stage, setStage] = createSignal<HTMLElement>()
  const [hands, setHands] = createSignal<V3>(angles())
  const [pose, setPose] = createSignal<V3>([0.1, -0.42, 0])
  const [narrow, setNarrow] = createSignal(false)
  const pointer = createPointer()

  let x = 0
  let y = 0
  const turn = createTurn({ home: true })
  const [lamp, setLamp] = createSignal<readonly [number, number]>([0, 0])

  onMount(() => {
    const query = matchMedia('(max-width: 860px)')
    const sync = () => setNarrow(query.matches)
    sync()
    query.addEventListener('change', sync)
  })

  createFrameLoop(
    (time, delta) => {
      const ease = 1 - Math.exp(-delta * 4)
      x += (pointer()[0] - x) * ease
      y += (pointer()[1] - y) * ease
      turn.step(delta)
      setLamp([x, y])
      setHands(angles())
      setPose([
        0.1 - y * 0.24,
        -0.42 + x * 0.55 + Math.sin(time * 0.5) * 0.09 - turn.angle(),
        Math.sin(time * 0.9) * 0.035 + x * 0.03,
      ])
    },
    { target: stage },
  )

  return (
    <section class="hero" id="top" ref={setStage}>
      <DitherShader
        class="hero-watch"
        field={WATCH_FIELD}
        matrix="bayer8"
        cell={2}
        palette={['--d0', '--d1', '--d2', '--d3']}
        uniforms={{
          handAngles: hands(),
          watchPose: pose(),
          lamp: lamp(),
          flip: flip(),
          watchCenter: narrow() ? [0.5, 0.56] : [0.7, 0.43],
          watchScale: narrow() ? 0.86 : 0.76,
        }}
      />
      <button
        class="hero-wind"
        type="button"
        aria-label="Spin the watch"
        data-held={turn.held()}
        {...turn.bind}
        onClick={() => {
          if (!turn.dragged()) turn.by(TAU)
        }}
      >
        <span class="hint">Give it a spin</span>
      </button>
      <div class="hero-copy">
        <p class="slab">
          <span>{shift() === 'night' ? 'Now on the night shift' : 'Off duty, allegedly'}</span>
        </p>
        <h1 class="wordmark">izuuhh</h1>
        <p class="story">
          {shift() === 'night'
            ? 'The city is asleep. One window is still lit, and somebody up there keeps pushing commits.'
            : 'The city is waking up. One desk is still warm, and nobody will say who pushed to main.'}
        </p>
        <div class="actions">
          <a class="btn btn-fill" href="#cases">
            <span>Open the case files</span>
          </a>
          <a class="btn" href={GITHUB} target="_blank" rel="noreferrer">
            <span>GitHub</span>
          </a>
        </div>
      </div>
      <Tape />
    </section>
  )
}

const TAPE = ['Do not cross', 'Compile in progress', 'Five open leads', 'Handle pixels with care']

const Tape = () => {
  const run = () => (
    <span>
      {[...TAPE, ...TAPE].map((text) => (
        <b>{text}</b>
      ))}
    </span>
  )
  return (
    <div class="tape" aria-hidden="true">
      <div>
        {run()}
        {run()}
      </div>
    </div>
  )
}
