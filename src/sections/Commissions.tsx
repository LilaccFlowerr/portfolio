/** Every project, laid out like Silver Palace's Commissions screen. */
import { createSignal, For, Show } from 'solid-js'
import { COMMISSIONS, GITHUB, type Repo } from '../data'
import './Commissions.css'

const Detail = (props: { repo: Repo; class: string }) => (
  <div class={`comm-detail ${props.class}`}>
    <h3>{props.repo.name}</h3>
    <p class="comm-meta">
      {[props.repo.method, `last seen ${props.repo.seen}`].filter(Boolean).join(' · ')}
    </p>
    <p class="comm-statement">{props.repo.statement ?? 'No statement on file.'}</p>
    <a href={`${GITHUB}/${props.repo.name}`} target="_blank" rel="noreferrer">
      Go
    </a>
  </div>
)

export const Commissions = () => {
  const [picked, setPicked] = createSignal<Repo>(COMMISSIONS[0]!.repos[0]!)

  return (
    <div class="comm">
      <div class="comm-list">
        <For each={COMMISSIONS}>
          {(set) => (
            <section>
              <h4>
                {set.group} <span>{set.repos.length}</span>
              </h4>
              <ul>
                <For each={set.repos}>
                  {(repo) => (
                    <li>
                      <button type="button" aria-pressed={picked() === repo} onClick={() => setPicked(repo)}>
                        <span>{repo.name}</span>
                        <small>{repo.method}</small>
                      </button>
                      <Show when={picked() === repo}>
                        <Detail repo={repo} class="comm-inline" />
                      </Show>
                    </li>
                  )}
                </For>
              </ul>
            </section>
          )}
        </For>
      </div>
      <Detail repo={picked()} class="comm-side" />
    </div>
  )
}
