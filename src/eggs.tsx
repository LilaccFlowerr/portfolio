import { createSignal, onCleanup, onMount, Show } from 'solid-js'

const [message, setMessage] = createSignal('')
const [train, setTrain] = createSignal(false)
let timer: ReturnType<typeof setTimeout> | undefined

export const say = (text: string) => {
  clearTimeout(timer)
  setMessage(text)
  timer = setTimeout(() => setMessage(''), 4200)
}

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches

const collapse = () => {
  say("rm: cannot remove 'izuuhh': too stubborn")
  if (still()) return
  document.querySelectorAll('main > section, footer').forEach((el, i) => {
    el.animate(
      [
        { transform: 'none' },
        { transform: `translateY(60vh) rotate(${i % 2 ? 9 : -7}deg)`, offset: 0.45 },
        { transform: `translateY(60vh) rotate(${i % 2 ? 9 : -7}deg)`, offset: 0.6 },
        { transform: 'none' },
      ],
      { duration: 1900, easing: 'cubic-bezier(.6,0,.2,1)' },
    )
  })
}

/** Typed anywhere on the page, outside form fields. */
const COMMANDS: Record<string, () => void> = {
  sudo: () => say('visitor is not in the sudoers file. This incident will be reported.'),
  ':q': () => say('E37: No write since last change (add ! to override)'),
  ':q!': () => say('You are out of vim. Nobody will believe you.'),
  btw: () => say('I use Arch, btw.'),
  neofetch: () => say('neofetch is retired. We fastfetch in this house.'),
  'rm -rf': collapse,
  sl: () => (still() ? say('choo choo') : setTrain(true)),
}

const TRAIN = String.raw`      ====        ________
  _D _|  |_______/        \__I_I_____
   |(_)---  |   H\________/ |   |
   /     |  |   H  |  |     |   |
  |      |  |   H  |__-----------------
  | ________|___H__/__|_____/[][]~\____
  |/ |   |-----------I_____I [][] []  D
__/ =| o |=-~~\  /~~\  /~~\  /~~\ ____Y
 |/-=|___|=    ||    ||    ||    |____/
  \_/      \O=====O=====O=====O/      `

export const Eggs = () => {
  onMount(() => {
    let typed = ''
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement
      if (event.ctrlKey || event.metaKey || event.altKey || target.closest('input, textarea')) return
      if (event.key.length !== 1) return
      typed = (typed + event.key.toLowerCase()).slice(-12)
      const hit = Object.keys(COMMANDS)
        .sort((a, b) => b.length - a.length)
        .find((command) => typed.endsWith(command))
      if (hit) COMMANDS[hit]?.()
    }
    addEventListener('keydown', onKey)
    onCleanup(() => removeEventListener('keydown', onKey))
    console.log('%c izuuhh ', 'background:#c4a1ff;color:#1a0f2b;font:italic 900 28px sans-serif')
    console.log('Snooping around the evidence? Try typing "sl" on the page.')
  })

  return (
    <>
      <div class="toast" role="status" data-open={message() !== ''}>
        <span>{message()}</span>
      </div>
      <Show when={train()}>
        <pre class="train" aria-hidden="true" onAnimationEnd={() => setTrain(false)}>
          {TRAIN}
        </pre>
      </Show>
    </>
  )
}
