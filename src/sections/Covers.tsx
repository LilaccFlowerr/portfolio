/** The projects as covers, each with its own 3D thing to spin. */
import { createSignal, For, Show } from 'solid-js'
import { createFrameLoop, DitherShader } from '@/lib/dither'
import { CASES, type Case } from '../data'
import { COVERS } from '../shaders/cover'

export const Cover = (props: { file: Case }) => {
  const art = COVERS[props.file.name as keyof typeof COVERS]
  const [stage, setStage] = createSignal<HTMLElement>()
  const [view, setView] = createSignal({ yaw: -0.4, pitch: 0.3, spin: 0 })
  const [tilt, setTilt] = createSignal<readonly [number, number]>([0, 0])
  let yaw = -0.4
  let lift = 0
  let speed = 0
  let spin = Math.random() * 9
  let last: { x: number; y: number } | undefined

  createFrameLoop(
    (_time, delta) => {
      spin += delta
      if (!last) {
        yaw += speed * delta
        speed *= Math.exp(-delta * 1.8)
        lift *= Math.exp(-delta * 2)
      }
      // Scrolling past tips the thing over, so it moves even untouched.
      const box = stage()?.getBoundingClientRect()
      const scroll = box ? (box.top + box.height / 2) / innerHeight - 0.5 : 0
      setView({ yaw: yaw + Math.sin(spin * 0.45) * 0.45 + scroll * 1.6, pitch: 0.22 + lift + scroll * 0.7, spin })
    },
    { target: stage },
  )

  const release = () => {
    last = undefined
    setTilt([0, 0])
  }

  return (
    <article class="cover">
      <div
        class="cover-art"
        ref={setStage}
        role="img"
        aria-label={`A 3D shape for ${props.file.name}. Drag to spin it.`}
        style={{ transform: `perspective(700px) rotateX(${tilt()[1]}deg) rotateY(${tilt()[0]}deg) scale(${tilt()[0] || tilt()[1] ? 0.97 : 1})` }}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId)
          last = { x: event.clientX, y: event.clientY }
          speed = 0
        }}
        onPointerMove={(event) => {
          const box = event.currentTarget.getBoundingClientRect()
          if (event.pointerType !== 'touch' || last)
            setTilt([((event.clientX - box.left) / box.width - 0.5) * 16, (0.5 - (event.clientY - box.top) / box.height) * 16])
          if (!last) return
          const by = (event.clientX - last.x) * 0.014
          yaw -= by
          speed = -by * 45
          lift = Math.max(-1.1, Math.min(1.1, lift + (event.clientY - last.y) * 0.01))
          last = { x: event.clientX, y: event.clientY }
        }}
        onPointerUp={release}
        onPointerCancel={release}
        onPointerLeave={() => !last && setTilt([0, 0])}
        onClick={() => (speed += 9)}
      >
        <DitherShader
          class="cover-gl"
          field={art.field}
          matrix="bayer8"
          cell={2}
          palette={art.palette}
          uniforms={{ ...view(), base: art.base }}
        />
      </div>
      <a href={props.file.href} target="_blank" rel="noreferrer">
        <h3>{props.file.name}</h3>
        <p>{props.file.hook}</p>
      </a>
      <Show when={props.file.method}>
        <small>{props.file.method}</small>
      </Show>
    </article>
  )
}

export const Covers = () => (
  <div class="covers">
    <For each={CASES}>{(file) => <Cover file={file} />}</For>
  </div>
)
