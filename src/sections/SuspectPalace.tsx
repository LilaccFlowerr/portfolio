/**
 * Silver Palace version of the Suspect section: a character screen where every
 * answer raises the trust level. Suspect.tsx is still here: swap the import in App.tsx.
 */
import { createSignal, For, onCleanup, Show } from 'solid-js'
import { DitherShader } from '@/lib/dither'
import { FETCH, QUESTIONS } from '../data'
import { say } from '../eggs'
import { MOON_FIELD } from '../shaders/moon'
import { flip, shift } from '../theme'
import { Corners } from './CasePalace'
import './SuspectPalace.css'

const OPENING = 'You have questions. I have until the coffee runs out.'
const TABS = ['Questions', 'Profile'] as const
const clock = () => new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })

export const SuspectPalace = () => {
  const [time, setTime] = createSignal(clock())
  const [tab, setTab] = createSignal<(typeof TABS)[number]>('Questions')
  const [line, setLine] = createSignal(OPENING)
  const [shown, setShown] = createSignal(OPENING.length)
  const [asked, setAsked] = createSignal<readonly number[]>([])

  let typing: ReturnType<typeof setInterval> | undefined
  const minute = setInterval(() => setTime(clock()), 5000)
  onCleanup(() => {
    clearInterval(minute)
    clearInterval(typing)
  })

  const finish = () => {
    clearInterval(typing)
    setShown(line().length)
  }
  const ask = (index: number) => {
    const question = QUESTIONS[index]
    if (!question) return
    clearInterval(typing)
    setLine(question.answer)
    if (!asked().includes(index)) setAsked([...asked(), index])
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return finish()
    setShown(0)
    typing = setInterval(() => {
      setShown(shown() + 1)
      if (shown() >= line().length) finish()
    }, 24)
  }

  // The last question stays sealed until the others are answered.
  const sealed = (index: number) => index === QUESTIONS.length - 1 && asked().length < index

  return (
    <section class="suspect-palace" id="suspect">
      <div class="palace">
        <Corners />
        <h2 class="palace-title">The suspect</h2>

        <div class="suspect-screen">
          <div class="suspect-stage">
            <div class="suspect-arch">
              <DitherShader
                class="suspect-art"
                field={MOON_FIELD}
                cell={3}
                palette={['--d0', '--d1', '--d2', '--d3']}
                uniforms={{ flip: flip() }}
                role="img"
                aria-hidden={false}
                aria-label="A full moon behind drifting clouds"
              />
            </div>
            <div class="suspect-speech" onClick={finish}>
              <p class="sr-only" aria-live="polite">
                {line()}
              </p>
              <p aria-hidden="true">
                <b>izuuhh | Suspect:</b>{' '}
                {line().slice(0, shown())}
                <span class="unsaid">{line().slice(shown())}</span>
              </p>
            </div>
          </div>

          <div class="suspect-ledger">
            <div class="suspect-trust">
              <p>
                <strong>izuuhh</strong>
                <span>
                  {asked().length} of {QUESTIONS.length} answered
                </span>
              </p>
              <p class="suspect-level">
                <span>Trust</span>
                {asked().length}
              </p>
              <div class="suspect-meter" aria-hidden="true">
                <For each={QUESTIONS}>{(_, i) => <i data-on={i() < asked().length} />}</For>
              </div>
            </div>

            <div class="suspect-tabs" role="group" aria-label="Ledger page">
              <For each={TABS}>
                {(name) => (
                  <button type="button" aria-pressed={tab() === name} onClick={() => setTab(name)}>
                    {name}
                  </button>
                )}
              </For>
            </div>

            <Show
              when={tab() === 'Questions'}
              fallback={
                <dl class="suspect-profile">
                  <For each={FETCH}>
                    {([label, value]) => (
                      <div>
                        <dt>{label}</dt>
                        <dd>
                          <Show when={label === 'OS'} fallback={value}>
                            <button type="button" onClick={() => say('I use Arch, btw.')}>
                              {value}
                            </button>
                          </Show>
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
              }
            >
              <ol class="suspect-rows" aria-label="Questions">
                <For each={QUESTIONS}>
                  {(question, i) => (
                    <li>
                      <button
                        type="button"
                        disabled={sealed(i())}
                        data-asked={asked().includes(i())}
                        onClick={() => ask(i())}
                      >
                        <svg viewBox="0 0 24 24" aria-hidden="true">
                          <path d="M4 5h16v11H11l-5 4v-4H4ZM8 9h8M8 12h5" />
                        </svg>
                        <span>{sealed(i()) ? `Sealed until trust ${i()}` : question.ask}</span>
                        <i />
                      </button>
                    </li>
                  )}
                </For>
              </ol>
            </Show>
          </div>
        </div>
      </div>
    </section>
  )
}
