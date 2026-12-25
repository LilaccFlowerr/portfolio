import { createSignal, For, onCleanup } from 'solid-js'
import { createFrameLoop, DitherShader } from '@/lib/dither'
import { FETCH } from '../data'
import { say } from '../eggs'
import { CAT_FIELD } from '../shaders/cat'
import { flip, shift } from '../theme'

const clock = () => new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })

export const Suspect = () => {
  const [portrait, setPortrait] = createSignal<HTMLDivElement>()
  const [look, setLook] = createSignal<readonly [number, number]>([0, 0])
  const [time, setTime] = createSignal(clock())
  const timer = setInterval(() => setTime(clock()), 5000)

  // The eyes aim at the pointer itself, wherever the card is on screen.
  let mouse: readonly [number, number] | null = null
  let x = 0
  let y = 0
  const move = (event: PointerEvent) => (mouse = [event.clientX, event.clientY])
  addEventListener('pointermove', move, { passive: true })
  onCleanup(() => {
    clearInterval(timer)
    removeEventListener('pointermove', move)
  })

  createFrameLoop(
    (_, delta) => {
      const box = portrait()?.getBoundingClientRect()
      if (!box || !mouse) return
      const dx = (mouse[0] - box.left - box.width / 2) / 320
      const dy = (box.top + box.height / 2 - mouse[1]) / 320
      const reach = Math.max(1, Math.hypot(dx, dy))
      const ease = 1 - Math.exp(-delta * 9)
      x += (dx / reach - x) * ease
      y += (dy / reach - y) * ease
      setLook([x, y])
    },
    { target: portrait },
  )

  return (
    <section class="suspect" id="suspect">
      <h2 class="title">The suspect</h2>
      <div class="fetch">
        <div class="mugshot" ref={setPortrait}>
          <DitherShader
            class="mugshot-art"
            field={CAT_FIELD}
            cell={3}
            palette={['--d0', '--d1', '--d2', '--d3']}
            uniforms={{ look: look(), flip: flip() }}
            role="img"
            aria-hidden={false}
            aria-label="Portrait of a cat in a fedora in front of the moon"
          />
        </div>
        <div class="readout">
          <p class="fetch-name">
            izuuhh<i>@</i>nightshift
          </p>
          <dl>
            <For each={FETCH}>
              {([label, value]) => (
                <div>
                  <dt>{label}</dt>
                  <dd>
                    <Value secret={label === 'OS'} value={value} />
                  </dd>
                </div>
              )}
            </For>
            <div>
              <dt>Theme</dt>
              <dd>{shift() === 'night' ? 'Night shift' : 'Morning after'}</dd>
            </div>
            <div>
              <dt>Your time</dt>
              <dd>{time()}</dd>
            </div>
          </dl>
          <div class="swatches" aria-hidden="true">
            <For each={['--d1', '--d2', '--d3', '--pink', '--blue', '--accent']}>
              {(name) => <i style={{ background: `var(${name})` }} />}
            </For>
          </div>
        </div>
      </div>
      <p class="story statement">
        “I make interfaces that look like they were printed at three in the morning. I like small tools,
        loud type and shaders that have no business running in a browser. I will not be taking questions
        about the cat.”
      </p>
    </section>
  )
}

/** The OS row is quietly clickable. */
const Value = (props: { secret: boolean; value: string }) =>
  props.secret ? (
    <button type="button" class="quiet" onClick={() => say('I use Arch, btw.')}>
      {props.value}
    </button>
  ) : (
    <>{props.value}</>
  )
