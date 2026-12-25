import { createSignal, onMount, Show } from 'solid-js'
import { Aurora } from '@/components/dithercn/aurora'
import { createFrameLoop, DitherShader } from '@/lib/dither'
import { GITHUB } from '../data'
import { createPointer } from '../pointer'
import { WATCH_FIELD } from '../shaders/watch'
import { flip } from '../theme'
import { createTurn } from '../turn'

const TAU = Math.PI * 2
type V3 = readonly [number, number, number]

/** Hours of the day passed per radian of drag. */
const HOURS_PER_TURN = 3

const clock = () => {
  const now = new Date()
  return { hour: now.getHours() + now.getMinutes() / 60 + now.getSeconds() / 3600, second: now.getSeconds() }
}

const wrap = (hour: number) => ((hour % 24) + 24) % 24

const part = (hour: number) =>
  hour < 6 ? 'night' : hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : hour < 22 ? 'evening' : 'night'

export const Hero = () => {
  const [stage, setStage] = createSignal<HTMLElement>()
  const [now, setNow] = createSignal(clock())
  const [pose, setPose] = createSignal<V3>([0.1, -0.42, 0])
  const [narrow, setNarrow] = createSignal(false)
  const pointer = createPointer()

  let x = 0
  let y = 0
  const turn = createTurn()
  const [lamp, setLamp] = createSignal<readonly [number, number]>([0, 0])
  const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches

  const hour = () => wrap(now().hour + turn.angle() * HOURS_PER_TURN)
  const moved = () => Math.abs(turn.angle()) > 0.03
  const hands = (): V3 => [((hour() % 12) / 12) * TAU, (hour() % 1) * TAU, (now().second / 60) * TAU]
  const label = () => {
    const total = Math.floor(hour() * 60)
    const two = (n: number) => String(n).padStart(2, '0')
    return `${two(Math.floor(total / 60))}:${two(total % 60)}`
  }
  const jump = (hours: number) => {
    turn.by(hours / HOURS_PER_TURN)
    if (still()) turn.step(0)
  }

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
      setNow(clock())
      setPose([
        0.1 - y * 0.24,
        -0.42 + x * 0.55 + Math.sin(time * 0.5) * 0.09,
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
          hour: hour(),
          watchPose: pose(),
          lamp: lamp(),
          flip: flip(),
          watchCenter: narrow() ? [0.5, 0.56] : [0.7, 0.43],
          watchScale: narrow() ? 0.86 : 0.76,
        }}
      />
      {/* Screen on the dark theme, multiply on the light one: the sky colour drops out. */}
      <Aurora
        class="hero-aurora"
        background={flip() ? '#ffffff' : '#000000'}
        color={flip() ? '#b79cf0' : '#b58cff'}
        tipColor="#ff9fcb"
        height={0.55}
        length={0.7}
        curtains={3}
        sway={1.4}
        rays={7}
        glow={1.6}
        shimmer={0.35}
        cell={3}
        mask="bottom"
      />
      <div
        class="hero-wind"
        role="slider"
        tabindex="0"
        aria-label="Time of day"
        aria-valuemin={0}
        aria-valuemax={23}
        aria-valuenow={Math.floor(hour())}
        aria-valuetext={`${label()}, ${part(hour())}`}
        data-held={turn.held()}
        {...turn.bind}
        onKeyDown={(event) => {
          const way = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[event.key]
          if (!way) return
          event.preventDefault()
          jump(way)
        }}
        onClick={() => {
          if (!turn.dragged()) jump(6)
        }}
      />
      <div class="hero-time">
        <span>
          <b>{label()}</b> {part(hour())}
        </span>
        <Show when={moved()} fallback={<em>Drag the watch to turn time</em>}>
          <button type="button" onClick={() => jump(-turn.angle() * HOURS_PER_TURN)}>
            Back to now
          </button>
        </Show>
      </div>
      <div class="hero-copy">
        <h1 class="wordmark">
          izuuhh <span class="wordmark-sub">makes things</span>
        </h1>
        <p class="story">CS student. Linux desktops, small apps and UI components.</p>
        <p class="links">
          <a href="#cases">Projects</a>
          <a href={GITHUB} target="_blank" rel="noreferrer">
            GitHub
          </a>
        </p>
      </div>
    </section>
  )
}
