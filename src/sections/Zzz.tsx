/**
 * The page under the hero in a Zenless Zone Zero-like style: thick ink panels,
 * pills, striped tape. Projects.tsx and SuspectPalace.tsx are still here.
 */
import { createSignal, For, Show } from 'solid-js'
import '@fontsource-variable/newsreader/standard.css'
import { CASES, COMMISSIONS, FETCH, GITHUB, QUESTIONS } from '../data'
import { ago, createGit } from '../git'
import { Cover } from './Covers'
import './Plain.css'
import './Zzz.css'

/** The three on the big stage; the order is the order of the tabs. */
const FAVOURITES = ['Nebula', 'tapes-deck', 'Mira']

const Tape = (props: { text: string }) => (
  <div class="z-tape" aria-hidden="true">
    <div>
      <For each={[0, 1]}>{() => <span>{`${props.text} /// `.repeat(6)}</span>}</For>
    </div>
  </div>
)

/** About me, as a chat: tap a question, get an answer. */
const About = (props: { avatar: string }) => {
  const [asked, setAsked] = createSignal<number[]>([])
  let log!: HTMLDivElement
  const ask = (i: number) => {
    setAsked([...asked(), i])
    queueMicrotask(() => log.scrollTo({ top: log.scrollHeight, behavior: 'smooth' }))
  }

  return (
    <section class="z-section" id="about">
      <h2 class="z-head">About me</h2>
      <div class="z-panel">
        <div class="z-id">
          <img src={props.avatar} alt="" width="76" height="76" />
          <div>
            <b>izuuhh</b>
            <span>CS student</span>
          </div>
        </div>
        <dl class="z-facts">
          <For each={FETCH}>
            {([label, value]) => (
              <div>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            )}
          </For>
        </dl>
        <div class="z-chat" ref={log} aria-live="polite">
          <p class="z-them">Hi, I make Linux desktop stuff. Ask me something.</p>
          <For each={asked()}>
            {(i) => (
              <>
                <p class="z-you">{QUESTIONS[i]!.ask}</p>
                <p class="z-them">{QUESTIONS[i]!.answer}</p>
              </>
            )}
          </For>
        </div>
        <div class="z-replies">
          <For each={QUESTIONS}>
            {(question, i) => (
              <Show when={!asked().includes(i())}>
                <button type="button" onClick={() => ask(i())}>
                  {question.ask}
                </button>
              </Show>
            )}
          </For>
        </div>
      </div>
    </section>
  )
}

/** One favourite at a time, picked like a character. */
const Favourites = () => {
  const files = FAVOURITES.map((name) => CASES.find((file) => file.name === name)!)
  const [index, setIndex] = createSignal(0)

  return (
    <section class="z-section" id="favs">
      <h2 class="z-head">Favourites</h2>
      <div class="z-panel z-stage">
        <p class="z-ghost" aria-hidden="true">
          {files[index()]!.name}
        </p>
        <Show when={files[index()]} keyed>
          {(file) => <Cover file={file} />}
        </Show>
        <div class="z-picks" role="group" aria-label="Favourite projects">
          <For each={files}>
            {(file, i) => (
              <button type="button" aria-pressed={index() === i()} onClick={() => setIndex(i())}>
                <b>{i() + 1}</b>
                {file.name}
              </button>
            )}
          </For>
        </div>
      </div>
    </section>
  )
}

const Projects = () => (
  <section class="z-section" id="cases">
    <h2 class="z-head">Projects</h2>
    <div class="z-two">
      <For each={CASES.filter((file) => !FAVOURITES.includes(file.name))}>{(file) => <Cover file={file} />}</For>
    </div>
    <For each={COMMISSIONS}>
      {(set) => (
        <details class="z-group">
          <summary>
            {set.group} <b>{set.repos.length}</b>
          </summary>
          <ul>
            <For each={set.repos}>
              {(repo) => (
                <li>
                  <a href={`${GITHUB}/${repo.name}`} target="_blank" rel="noreferrer">
                    <b>{repo.name}</b>
                    <span>{repo.statement}</span>
                  </a>
                </li>
              )}
            </For>
          </ul>
        </details>
      )}
    </For>
  </section>
)

export const Zzz = () => {
  const git = createGit()

  return (
    <>
      <Tape text="ABOUT ME" />
      <About avatar={git().profile.avatar} />
      <Tape text="FAVOURITES" />
      <Favourites />
      <Tape text="ALL PROJECTS" />
      <Projects />
      <Tape text="GITHUB" />
      <section class="z-section" id="github">
        <h2 class="z-head">GitHub</h2>
        <div class="z-stats">
          <p>
            <b>{git().profile.repos}</b>repos
          </p>
          <p>
            <b>{git().total}</b>commits
          </p>
          <p>
            <b>{git().profile.followers}</b>followers
          </p>
        </div>
        <ul class="z-commits">
          <For each={git().commits.slice(0, 5)}>
            {(commit) => (
              <li>
                <a href={commit.url} target="_blank" rel="noreferrer">
                  <small>
                    {commit.repo.split('/').pop()} · {ago(commit.date)}
                  </small>
                  {commit.message}
                </a>
              </li>
            )}
          </For>
        </ul>
        <a class="z-go" href={GITHUB} target="_blank" rel="noreferrer">
          Open my GitHub
        </a>
      </section>
    </>
  )
}
