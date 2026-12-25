import { createSignal, For, Show } from 'solid-js'
import { CASES, type Case } from '../data'
import { Evidence } from './Evidence'
import { Title } from './Title'

const Dossier = (props: { file: Case }) => (
  <article class="dossier" id="dossier" role="tabpanel" aria-labelledby={`tab-${props.file.id}`}>
    <div class="folder-tab">Case {props.file.id}</div>
    <div class="folder">
      <figure class="photo">
        <Evidence exhibit={props.file.exhibit} label={props.file.caption} />
        <figcaption>{props.file.caption}</figcaption>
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
      <div class="cases-head">
        <Title>Case files</Title>
        <p class="story">Pick up the evidence and turn it around. Your pointer holds the lamp.</p>
      </div>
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
