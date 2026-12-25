/**
 * Full-screen version of the Cases section: one exhibit fills the screen.
 * CaseDossier.tsx and Cases.tsx are still here: swap the import in App.tsx.
 */
import { createSignal, For, Show } from 'solid-js'
import { CASES, type Case } from '../data'
import { Evidence } from './Evidence'
import './CaseStage.css'

const Scene = (props: { file: Case }) => (
  <>
    <div class="stage-art">
      <Evidence exhibit={props.file.exhibit} label={props.file.caption} cell={3} />
    </div>
    <p class="stage-caption">{props.file.caption}</p>
  </>
)

export const CaseStage = () => {
  const [index, setIndex] = createSignal(0)
  const file = () => CASES[index()]!
  const marks: HTMLButtonElement[] = []

  /** Changing case runs through the same slanted wipe as the theme switch. */
  const go = (to: number) => {
    const next = (to + CASES.length) % CASES.length
    if (next === index()) return
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    if (still || !document.startViewTransition) setIndex(next)
    else document.startViewTransition(() => setIndex(next))
  }

  const onKeyDown = (event: KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key]
    if (!step) return
    event.preventDefault()
    const next = (index() + step + CASES.length) % CASES.length
    go(next)
    marks[next]?.focus()
  }

  // Dragging the object turns it, so swiping between cases happens on the text.
  let from: number | null = null
  const swipeStart = (event: PointerEvent) => (from = event.clientX)
  const swipeEnd = (event: PointerEvent) => {
    if (from === null) return
    const by = event.clientX - from
    from = null
    if (Math.abs(by) > 60) go(index() + (by < 0 ? 1 : -1))
  }

  return (
    <section class="cases stage-section" id="cases">
      <div class="stage">
        <Show when={file()} keyed>
          {(current) => <Scene file={current} />}
        </Show>

        <h2 class="stage-title">
          <span>Case files</span>
        </h2>

        <div
          class="stage-info"
          id="dossier"
          role="tabpanel"
          onPointerDown={swipeStart}
          onPointerUp={swipeEnd}
          onPointerCancel={() => (from = null)}
        >
          <Show when={file()} keyed>
            {(current) => (
              <>
                <p class="stage-status">
                  <span>
                    {current.id} / {current.stamp}
                  </span>
                </p>
                <h3 class="stage-name">{current.name}</h3>
                <p class="stage-hook">
                  <span>{current.hook}</span>
                </p>
                <dl>
                  <For
                    each={[
                      ['Motive', current.motive],
                      ['Method', current.method],
                      ['Verdict', current.verdict],
                    ]}
                  >
                    {([label, value]) => (
                      <div>
                        <dt>
                          <span>{label}</span>
                        </dt>
                        <dd>{value}</dd>
                      </div>
                    )}
                  </For>
                </dl>
                <Show when={current.href}>
                  <a class="btn btn-fill" href={current.href} target="_blank" rel="noreferrer">
                    <span>Inspect the source</span>
                  </a>
                </Show>
              </>
            )}
          </Show>
        </div>

        <div class="stage-nav">
          <button type="button" class="stage-step" aria-label="Previous case" onClick={() => go(index() - 1)}>
            <span>‹</span>
          </button>
          <div role="tablist" aria-label="Projects" onKeyDown={onKeyDown}>
            <For each={CASES}>
              {(entry, i) => (
                <button
                  ref={(el) => (marks[i()] = el)}
                  type="button"
                  role="tab"
                  aria-label={entry.name}
                  aria-controls="dossier"
                  aria-selected={index() === i()}
                  tabindex={index() === i() ? 0 : -1}
                  onClick={() => go(i())}
                >
                  <i />
                </button>
              )}
            </For>
          </div>
          <button type="button" class="stage-step" aria-label="Next case" onClick={() => go(index() + 1)}>
            <span>›</span>
          </button>
        </div>
      </div>
    </section>
  )
}
