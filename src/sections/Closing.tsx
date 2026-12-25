import { createSignal } from 'solid-js'
import { createFrameLoop, DitherShader } from '@/lib/dither'
import { GITHUB } from '../data'
import { createPointer } from '../pointer'
import { CITY_FIELD } from '../shaders/city'
import { flip, shift, toggleShift } from '../theme'
import { Title } from './Title'

export const Closing = () => {
  const [stage, setStage] = createSignal<HTMLElement>()
  const [drift, setDrift] = createSignal(0)
  const pointer = createPointer()
  createFrameLoop(
    (_, delta) => setDrift(drift() + (pointer()[0] - drift()) * (1 - Math.exp(-delta * 2.5))),
    { target: stage },
  )

  return (
    <footer class="closing" id="tip" ref={setStage}>
      <DitherShader
        class="closing-city"
        field={CITY_FIELD}
        cell={3}
        fps={24}
        palette={['--d0', '--d1', '--d2', '--d3']}
        uniforms={{ cityShift: drift(), flip: flip() }}
      />
      <div class="closing-copy">
        <Title>Say hi</Title>
        <p class="story">Find me on GitHub, or come hang out in the Nebula Discord.</p>
        <div class="actions">
          <a class="btn btn-fill" href={GITHUB} target="_blank" rel="noreferrer">
            <span>GitHub</span>
          </a>
          <a class="btn btn-fill" href="https://discord.gg/jwGwtg68qt" target="_blank" rel="noreferrer">
            <span>Nebula Discord</span>
          </a>
          <button class="btn" type="button" onClick={toggleShift}>
            <span>{shift() === 'night' ? 'Light mode' : 'Dark mode'}</span>
          </button>
        </div>
      </div>
      <p class="fine">Try typing "sl" somewhere on this page.</p>
    </footer>
  )
}
