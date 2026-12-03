import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

/* Pages manifest (performance, 2026-12-03): the client used to eager-glob
   all 53 page JSONs into the main bundle (1.1 MB of data parsed on every
   page, on every phone). The manifest carries only each page's metadata
   (path, lang, title, meta tags — everything except `hero` and `blocks`),
   which is all the router needs up front; the full page data loads per
   route from its own chunk (see src/lib/site.ts). The manifest is built
   from the JSON files at build/dev start, so it can never drift from
   the data it describes. */
const PAGES_DIR = fileURLToPath(new URL('./src/data/pages', import.meta.url))

function pagesManifest(): Plugin {
  const VIRTUAL = 'virtual:dadmor-pages-manifest'
  const RESOLVED = '\0' + VIRTUAL
  return {
    name: 'dadmor-pages-manifest',
    resolveId(id) {
      if (id === VIRTUAL) return RESOLVED
    },
    load(id) {
      if (id !== RESOLVED) return
      const files = readdirSync(PAGES_DIR).filter((f) => f.endsWith('.json')).sort()
      const metas = files.map((f) => {
        const data = JSON.parse(readFileSync(join(PAGES_DIR, f), 'utf-8')) as Record<string, unknown>
        /* Only what the client router reads. Title/description/OG/JSON-LD
           for crawlers come from the JSON files themselves at prerender
           time, so carrying them in the bundle would be dead weight. */
        return { path: data.path, lang: data.lang, title: data.title }
      })
      return `export default ${JSON.stringify(metas)}`
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), pagesManifest()],
})
