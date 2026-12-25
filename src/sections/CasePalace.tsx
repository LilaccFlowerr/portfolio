/**
 * Silver Palace version of the Cases section. CaseStage.tsx, CaseDossier.tsx
 * and Cases.tsx are still here: swap the import in App.tsx.
 */
import { createSignal, For, Show } from 'solid-js'
import { DitherShader } from '@/lib/dither'
import '@fontsource-variable/newsreader/standard.css'
import { CASES, COMMISSIONS, type Case, type Exhibit } from '../data'
import { CITY_FIELD } from '../shaders/city'
import { flip } from '../theme'
import { Commissions } from './Commissions'
import { Evidence } from './Evidence'
import './CasePalace.css'

/** Small line drawings of each exhibit, for the medallions. */
const ICONS: Record<Exhibit, string> = {
  bayer: 'M5 19V11h3.5v8M10.25 19V5h3.5v14M15.5 19V9H19v10M3 19h18',
  tram: 'M7 6h10a1 1 0 0 1 1 1v10H6V7a1 1 0 0 1 1-1ZM6 12h12M9 17l-2 3M15 17l2 3M12 6V3M9 3h6M9 14.5h.01M15 14.5h.01',
  radio: 'M4 9h16v11H4zM7 9l10-5M9 17a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM14 13h3M14 16h3',
  weight: 'M5 17a7 7 0 0 1 14 0ZM4 20h16M9 13a4 4 0 0 1 3-2',
  handheld: 'M6 3h12v18H6zM8.5 5.5h7V11h-7zM9 15.5h3M10.5 14v3M15 15h.01M14 17h.01',
}

const CORNER = 'M2 62V14C2 7 7 2 14 2h48M8 40V18c0-6 4-10 10-10h22M14 26c8 2 14-4 12-12-7-1-11 5-8 9 2 3 7 1 6-2M2 62c6-2 8-6 6-12M62 2c-2 6-6 8-12 6'

export const Corners = () => (
  <For each={['tl', 'tr', 'bl', 'br']}>
    {(at) => (
      <svg class={`palace-corner palace-${at}`} viewBox="0 0 64 64" aria-hidden="true">
        <path d={CORNER} />
      </svg>
    )}
  </For>
)

/** How far (radians, either way) the object must be turned to open each clue. */
const NEEDS = [0.7, 1.8, 3]

const File = (props: { file: Case; opened: number; onOpen: (count: number) => void }) => {
  let last = 0
  let turned = 0
  const track = (angle: number) => {
    turned += Math.abs(angle - last)
    last = angle
    const count = NEEDS.filter((need) => turned >= need).length
    if (count > props.opened) props.onOpen(count)
  }
  const clues = () => [
    ['Motive', props.file.motive],
    ['Method', props.file.method],
    ['Verdict', props.file.verdict],
  ]

  return (
    <article class="palace-file" id="dossier" role="tabpanel" aria-labelledby={`tab-${props.file.id}`}>
      <header>
        <p class="palace-status">
          Case {props.file.id} · {props.file.stamp}
        </p>
        <h3>{props.file.name}</h3>
        <p class="palace-hook">{props.file.hook}</p>
      </header>

      <figure class="palace-exhibit">
        <div class="palace-lens">
          <Evidence exhibit={props.file.exhibit} label={props.file.caption} onTurn={track} />
          <svg class="palace-dial" viewBox="0 0 200 200" aria-hidden="true">
            <circle cx="100" cy="100" r="98" />
            <circle cx="100" cy="100" r="93" class="ticks" />
            <circle cx="100" cy="100" r="88" />
            <path d="M100 0l4 7-4 7-4-7ZM100 186l4 7-4 7-4-7ZM0 100l7-4 7 4-7 4ZM186 100l7-4 7 4-7 4Z" />
          </svg>
        </div>
        <figcaption>{props.file.caption}</figcaption>
      </figure>

      <ol class="palace-clues">
        <For each={clues()}>
          {([label, value], i) => (
            <li data-open={i() < props.opened}>
              <span class="palace-label">{label}</span>
              <Show
                when={i() < props.opened}
                fallback={
                  <button type="button" onClick={() => props.onOpen(i() + 1)}>
                    Sealed: turn the evidence, or tap to break the seal
                  </button>
                }
              >
                <p>{value}</p>
              </Show>
            </li>
          )}
        </For>
      </ol>

      <Show when={props.file.href}>
        <a class="palace-source" href={props.file.href} target="_blank" rel="noreferrer">
          Inspect the source
        </a>
      </Show>
    </article>
  )
}

export const CasePalace = () => {
  const [index, setIndex] = createSignal(0)
  const [opened, setOpened] = createSignal<Record<string, number>>({})
  const tabs: HTMLButtonElement[] = []
  const [all, setAll] = createSignal(false)
  const total = COMMISSIONS.reduce((sum, set) => sum + set.repos.length, 0)

  const onKeyDown = (event: KeyboardEvent) => {
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key]
    if (!step) return
    event.preventDefault()
    const next = (index() + step + CASES.length) % CASES.length
    setIndex(next)
    tabs[next]?.focus()
  }

  return (
    <section class="cases palace-section" id="cases">
      <DitherShader
        class="palace-city"
        field={CITY_FIELD}
        cell={3}
        animate={false}
        palette={['--d0', '--d1', '--d2', '--d3']}
        uniforms={{ cityShift: 0, flip: flip() }}
      />
      <div class="palace">
        <Corners />
        <h2 class="palace-title">Case files</h2>
        <div class="palace-views" role="group" aria-label="Case list">
          <button type="button" aria-pressed={!all()} onClick={() => setAll(false)}>
            Featured cases
          </button>
          <button type="button" aria-pressed={all()} onClick={() => setAll(true)}>
            All commissions ({total})
          </button>
        </div>
        <Show when={!all()} fallback={<Commissions />}>
          <div class="palace-medals" role="tablist" aria-label="Projects" onKeyDown={onKeyDown}>
            <For each={CASES}>
              {(file, i) => (
                <button
                  ref={(el) => (tabs[i()] = el)}
                  type="button"
                  role="tab"
                  id={`tab-${file.id}`}
                  aria-label={file.name}
                  aria-controls="dossier"
                  aria-selected={index() === i()}
                  tabindex={index() === i() ? 0 : -1}
                  onClick={() => setIndex(i())}
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d={ICONS[file.exhibit]} />
                  </svg>
                </button>
              )}
            </For>
          </div>
          <Show when={CASES[index()]} keyed>
            {(file) => (
              <File
                file={file}
                opened={opened()[file.id] ?? 0}
                onOpen={(count) => setOpened({ ...opened(), [file.id]: count })}
              />
            )}
          </Show>
        </Show>
      </div>
    </section>
  )
}
