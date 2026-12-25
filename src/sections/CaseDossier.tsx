/**
 * Dossier-screen version of the Cases section. The previous one is still in
 * Cases.tsx: swap the import in App.tsx to go back.
 */
import { createSignal, For, Show } from 'solid-js'
import '@fontsource-variable/newsreader/standard.css'
import { CASES, type Case } from '../data'
import { Evidence } from './Evidence'
import { Title } from './Title'
import './CaseDossier.css'

const Record = (props: { file: Case }) => (
  <article class="file-record" id="dossier" role="tabpanel" aria-labelledby={`tab-${props.file.id}`}>
    <figure class="file-exhibit">
      <Evidence exhibit={props.file.exhibit} label={props.file.caption} />
      <figcaption>{props.file.caption}</figcaption>
    </figure>
    <div class="file-report">
      <p class="file-status" data-status={props.file.stamp}>
        Case {props.file.id} <i aria-hidden="true" /> {props.file.stamp}
      </p>
      <h3>{props.file.name}</h3>
      <p class="file-hook">{props.file.hook}</p>
      <dl>
        <div>
          <dt>Motive</dt>
          <dd>{props.file.motive}</dd>
        </div>
        <div>
          <dt>Method</dt>
          <dd>{props.file.method}</dd>
        </div>
        <div>
          <dt>Verdict</dt>
          <dd>{props.file.verdict}</dd>
        </div>
      </dl>
      <Show when={props.file.href}>
        <a class="btn btn-fill" href={props.file.href} target="_blank" rel="noreferrer">
          <span>Inspect the source</span>
        </a>
      </Show>
    </div>
  </article>
)

export const CaseDossier = () => {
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
      <div class="file-screen">
        <div class="file-index" role="tablist" aria-label="Projects" onKeyDown={onKeyDown}>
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
                class="file-entry"
                onClick={() => setIndex(i())}
              >
                <span class="file-mark">
                  <span>{file.id.slice(-2)}</span>
                </span>
                <span class="file-name">{file.name}</span>
              </button>
            )}
          </For>
        </div>
        <Show when={CASES[index()]} keyed>
          {(file) => <Record file={file} />}
        </Show>
      </div>
    </section>
  )
}
