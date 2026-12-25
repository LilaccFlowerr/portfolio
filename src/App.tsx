import { Eggs } from './eggs'
import { Activity } from './sections/Activity'
import { CasePalace } from './sections/CasePalace'
import { Closing } from './sections/Closing'
import { Hero } from './sections/Hero'
import { SuspectPalace } from './sections/SuspectPalace'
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
        <a href="#activity" class="nav-extra">Activity</a>
      </nav>
      <button
        class="shift"
        type="button"
        role="switch"
        aria-checked={shift() === 'morning'}
        aria-label="Morning theme"
        onClick={toggleShift}
      >
        <i class="orb" />
      </button>
    </header>
    <main>
      <Hero />
      <CasePalace />
      <SuspectPalace />
      <Activity />
    </main>
    <Closing />
    <Eggs />
  </>
)

export default App
