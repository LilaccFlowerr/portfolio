import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import browserslist from 'browserslist'
import { browserslistToTargets } from 'lightningcss'
import { defineConfig } from 'vite'
import solid from 'vite-plugin-solid'

// Same targets as dither-sdk: without them color-mix() shifts the inks' hue.
const targets = browserslistToTargets(
  browserslist(['chrome 111', 'edge 111', 'firefox 111', 'safari 16.4']),
)

export default defineConfig({
  // Relative paths, so the build works under /<repo>/ on GitHub Pages too.
  base: './',
  devtools: {
    // Remove this `apply` property to enable devtools for build as well
    apply: 'serve',
  },
  plugins: [solid(), tailwindcss()],
  css: { transformer: 'lightningcss', lightningcss: { targets } },
  build: { cssMinify: 'lightningcss' },
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
})
