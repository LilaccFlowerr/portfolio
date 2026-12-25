import { For } from 'solid-js'
import { Heatmap } from '@/components/dithercn/heatmap'
import { ACTIVITY, GITHUB, SIGHTINGS } from '../data'

export const Activity = () => (
  <section class="activity" id="activity">
    <div class="activity-head">
      <h2 class="title">Known movements</h2>
      <a class="btn" href={GITHUB} target="_blank" rel="noreferrer">
        <span>Follow on GitHub</span>
      </a>
    </div>
    <div class="board">
      <Heatmap data={ACTIVITY} weekStart={1} unit="commit" cell={4} color="--d2" />
      <p class="note">Reconstructed from memory. Sample data for now.</p>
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
