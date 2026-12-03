import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/tokens.css'
import './styles/legacy.css'
import './styles/v5.css'
import App from './App.tsx'
import { PAGES_META, metaForRoute, loadPageData } from './lib/site'

/* Performance (2026-12-03): two changes from the v30 setup.
   1. The hero canvas chunk (three.js, ~925 KB raw) is NO LONGER
      preloaded here. The old bare import ran on every page, so even a
      visitor reading one article downloaded and parsed three.js for a
      canvas that only exists on the homepage. Hero.tsx lazy-loads it
      on mount, on the homepage only, over the instant CSS backdrop.
   2. Page data is per-route now: the current page's chunk is awaited
      before the first render (the prerendered HTML is already on
      screen while it lands), and the remaining pages prefetch in idle
      time so in-site navigation stays instant. Prefetch is skipped on
      data-saver connections. */
const here = metaForRoute(window.location.pathname)
const notFound = PAGES_META.find((p) => p.path === '404.html')!

function prefetchRest() {
  const conn = (navigator as { connection?: { saveData?: boolean } }).connection
  if (conn?.saveData) return
  const idle =
    window.requestIdleCallback ??
    ((cb: () => void) => window.setTimeout(cb, 1200))
  idle(() => {
    for (const m of PAGES_META) {
      if (m.path !== '404.html') void loadPageData(m).catch(() => {})
    }
  })
}

async function boot() {
  try {
    await loadPageData(here ?? notFound)
  } catch {
    /* The shell renders its placeholder; a reload can retry. */
  }
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
  prefetchRest()
}

void boot()
