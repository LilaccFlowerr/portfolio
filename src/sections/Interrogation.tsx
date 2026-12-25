import { createSignal, For, onCleanup } from 'solid-js'
import { QUESTIONS } from '../data'

const OPENING = 'You have questions. I have until the coffee runs out.'

/** Dialogue with the suspect. `onTalk` lets the portrait move its mouth. */
export const Interrogation = (props: { onTalk: (talking: boolean, wary: boolean) => void }) => {
  const [line, setLine] = createSignal(OPENING)
  const [shown, setShown] = createSignal(OPENING.length)
  const [asked, setAsked] = createSignal<readonly number[]>([])
  let timer: ReturnType<typeof setInterval> | undefined

  const finish = () => {
    clearInterval(timer)
    setShown(line().length)
    props.onTalk(false, false)
  }
  const ask = (index: number) => {
    const question = QUESTIONS[index]
    if (!question) return
    clearInterval(timer)
    setLine(question.answer)
    if (!asked().includes(index)) setAsked([...asked(), index])
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      finish()
      return
    }
    setShown(0)
    props.onTalk(true, question.wary ?? false)
    timer = setInterval(() => {
      setShown(shown() + 1)
      if (shown() >= line().length) finish()
    }, 24)
  }
  onCleanup(() => clearInterval(timer))

  // The last question stays off the table until the others are answered.
  const open = () => asked().length >= QUESTIONS.length - 1

  return (
    <div class="interview">
      <div class="speech" onClick={finish}>
        <p class="sr-only" aria-live="polite">
          {line()}
        </p>
        <p class="story" aria-hidden="true">
          {line().slice(0, shown())}
          <span class="unsaid">{line().slice(shown())}</span>
        </p>
      </div>
      <ul class="questions" aria-label="Questions">
        <For each={QUESTIONS}>
          {(question, i) => (
            <li hidden={i() === QUESTIONS.length - 1 && !open()}>
              <button type="button" data-asked={asked().includes(i())} onClick={() => ask(i())}>
                {question.ask}
              </button>
            </li>
          )}
        </For>
      </ul>
    </div>
  )
}
