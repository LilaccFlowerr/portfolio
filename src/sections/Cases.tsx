import { createSignal, For, Match, Show, Switch } from 'solid-js'
import { Contours } from '@/components/dithercn/contours'
import { Galaxy } from '@/components/dithercn/galaxy'
import { Moire } from '@/components/dithercn/moire'
import { Ridgelines } from '@/components/dithercn/ridgelines'
import { Tunnel } from '@/components/dithercn/tunnel'
import type { DitherPalette } from '@/lib/dither'
import { CASES, type Case, type Visual } from '../data'

const INKS: DitherPalette = ['--d0', '--d1', '--d2', '--d3']

const Exhibit = (props: { visual: Visual }) => (
  <Switch>
    <Match when={props.visual === 'moire'}>
      <Moire class="photo-art" />
    </Match>
    <Match when={props.visual === 'galaxy'}>
      <Galaxy class="photo-art" />
    </Match>
    <Match when={props.visual === 'contours'}>
      <Contours class="photo-art" palette={INKS} />
    </Match>
    <Match when={props.visual === 'tunnel'}>
      <Tunnel class="photo-art" palette={INKS} />
    </Match>
    <Match when={props.visual === 'ridgelines'}>
      <Ridgelines class="photo-art" palette={INKS} />
    </Match>
  </Switch>
)

const Dossier = (props: { file: Case }) => (
  <article class="dossier" id="dossier" role="tabpanel" aria-labelledby={`tab-${props.file.id}`}>
    <div class="folder-tab">Case {props.file.id}</div>
    <div class="folder">
      <figure class="photo">
        <Exhibit visual={props.file.visual} />
        <figcaption>{props.file.exhibit}</figcaption>
      </figure>
      <div class="report">
        <h3>{props.file.name}</h3>
        <p class="story">{props.file.hook}</p>
        <dl>
          <dt>Motive</dt>
          <dd>{props.file.motive}</dd>
          <dt>Method</dt>
          <dd>{props.file.method}</dd>
          <dt>Verdict</dt>
          <dd>{props.file.verdict}</dd>
        </dl>
        <Show when={props.file.href}>
          <a class="btn btn-fill" href={props.file.href} target="_blank" rel="noreferrer">
            <span>Inspect the source</span>
          </a>
        </Show>
      </div>
      <div class="stamp" data-stamp={props.file.stamp}>
        {props.file.stamp}
      </div>
    </div>
  </article>
)

export const Cases = () => {
  const [index, setIndex] = createSignal(0)
  const tabs: HTMLButtonElement[] = []

  const onKeyDown = (event: KeyboardEvent) => {
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key]
    if (!step) return
    event.preventDefault()
    const next = (index() + step + CASES.length) % CASES.length
    setIndex(next)
    tabs[next]?.focus()
  }

  return (
    <section class="cases" id="cases">
      <h2 class="title">Case files</h2>
      <div class="cases-grid">
        <div class="case-list" role="tablist" aria-label="Projects" onKeyDown={onKeyDown}>
          <For each={CASES}>
            {(file, i) => (
              <button
                ref={(el) => (tabs[i()] = el)}
                type="button"
                role="tab"
                id={`tab-${file.id}`}
                aria-controls="dossier"
                aria-selected={index() === i()}
                tabindex={index() === i() ? 0 : -1}
                class="case-tab"
                onClick={() => setIndex(i())}
              >
                <span>
                  <small>{file.id}</small>
                  {file.name}
                </span>
              </button>
            )}
          </For>
        </div>
        <Show when={CASES[index()]} keyed>
          {(file) => <Dossier file={file} />}
        </Show>
      </div>
    </section>
  )
}
