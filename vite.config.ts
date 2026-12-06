import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, type Plugin } from 'vite'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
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
const CMS_DIR = fileURLToPath(new URL('./src/data/articles-cms', import.meta.url))
const CMS_INDEX = fileURLToPath(new URL('./src/data/articles-cms-index.json', import.meta.url))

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
      const states = existsSync(CMS_INDEX)
        ? (JSON.parse(readFileSync(CMS_INDEX, 'utf-8')) as { states?: Record<string, string> }).states ?? {}
        : {}
      const staticFiles = readdirSync(PAGES_DIR).filter((f) => f.endsWith('.json')).sort()
      const cmsFiles = existsSync(CMS_DIR) ? readdirSync(CMS_DIR).filter((f) => f.endsWith('.json')).sort() : []
      const entries = [
        ...staticFiles.map((f) => ({ file: join(PAGES_DIR, f), cms: false })),
        ...cmsFiles.map((f) => ({ file: join(CMS_DIR, f), cms: true })),
      ]
      const metas = entries.flatMap(({ file, cms }) => {
        const data = JSON.parse(readFileSync(file, 'utf-8')) as Record<string, unknown>
        const slug = String(data.path ?? '').match(/^(?:en\/)?articles\/([^/]+)\/index\.html$/)?.[1]
        if (!cms && slug && states[slug]) return []
        /* Only what the client router reads. Title/description/OG/JSON-LD
           for crawlers come from the JSON files themselves at prerender
           time, so carrying them in the bundle would be dead weight. */
        return [{ path: data.path, lang: data.lang, title: data.title }]
      })
      return `export default ${JSON.stringify(metas)}`
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ isSsrBuild }) => ({
  /* tailwindcss() exists ONLY for the Liquid Glass search component
     (src/styles/glass-tailwind.css, imported by the lazy SiteSearch
     chunk): the kit's markup is written in Tailwind utilities. No other
     stylesheet uses Tailwind directives, so the rest of the site's CSS
     pipeline is untouched, and the generated utilities land in the
     search chunk, not in the main bundle. */
  plugins: [react(), tailwindcss(), pagesManifest()],
  build: {
    /* The prerenderer reads the client manifest to modulepreload each
       page's own component + data chunks in its HTML head, so they
       download in parallel with the main bundle instead of being
       discovered only after it executes (scripts/prerender.mjs). */
    manifest: true,
  },
  resolve: {
    alias: [
      /* Page components (performance, 2026-12-03): the client build
         resolves the registry to lazy per-route chunks, so a visitor
         downloads only the components of the page they are on. The SSR
         build keeps the synchronous components, because the
         prerenderer's renderToString cannot await lazy chunks (and the
         server bundle's size never reaches a browser). */
      {
        find: /^#page-impls$/,
        replacement: fileURLToPath(
          new URL(isSsrBuild ? './src/pages/impls-sync.ts' : './src/pages/impls-lazy.ts', import.meta.url),
        ),
      },
    ],
  },
}))
