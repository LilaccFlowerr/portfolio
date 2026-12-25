import { Eggs } from './eggs'
import { Closing } from './sections/Closing'
import { Hero } from './sections/Hero'
import { Zzz } from './sections/Zzz'
import { shift, toggleShift } from './theme'

const App = () => (
  <>
    <header class="bar">
      <a class="bar-mark" href="#top">
        <span>izuuhh</span>
      </a>
      <nav aria-label="Sections">
        <a href="#about">About</a>
        <a href="#favs">Favs</a>
        <a href="#cases">Projects</a>
        <a href="#github">GitHub</a>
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
      <Zzz />
    </main>
    <Closing />
    <Eggs />
  </>
)

export default App
