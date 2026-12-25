import { For } from 'solid-js'
import { GITHUB, SIGHTINGS } from '../data'
import { Title } from './Title'

export const Activity = () => (
  <section class="activity" id="activity">
    <div class="activity-head">
      <Title>Known movements</Title>
      <a class="btn" href={GITHUB} target="_blank" rel="noreferrer">
        <span>Follow on GitHub</span>
      </a>
    </div>
    <ol class="sightings">
      <For each={SIGHTINGS}>
        {(item) => (
          <li>
            <time>{item.when}</time>
            <div>
              <h3>{item.what}</h3>
              <p>{item.note}</p>
            </div>
          </li>
        )}
      </For>
    </ol>
  </section>
)
