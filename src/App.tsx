import { Eggs } from './eggs'
import { Activity } from './sections/Activity'
import { Cases } from './sections/Cases'
import { Closing } from './sections/Closing'
import { Hero } from './sections/Hero'
import { Suspect } from './sections/Suspect'
import { shift, toggleShift } from './theme'

const App = () => (
  <>
    <header class="bar">
      <a class="bar-mark" href="#top">
        <span>izuuhh</span>
      </a>
      <nav aria-label="Sections">
        <a href="#cases">Cases</a>
        <a href="#suspect">Suspect</a>
        <a href="#activity">Activity</a>
      </nav>
      <button
        class="shift"
        type="button"
        role="switch"
        aria-checked={shift() === 'morning'}
        aria-label="Morning theme"
        onClick={toggleShift}
      >
        <span data-on={shift() === 'night'}>Night</span>
        <span data-on={shift() === 'morning'}>Morning</span>
      </button>
    </header>
    <main>
      <Hero />
      <Cases />
      <Suspect />
      <Activity />
    </main>
    <Closing />
    <Eggs />
  </>
)

export default App
