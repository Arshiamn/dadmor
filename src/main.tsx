import { StrictMode } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import './styles/tokens.css'
import './styles/legacy.css'
import './styles/v5.css'
import App from './App.tsx'
import { PAGES_META, metaForRoute, loadPageData, pagePath } from './lib/site'
import { loadPageComponent, type PageKind } from './pages/registry'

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
  const nav = navigator as {
    connection?: { saveData?: boolean; effectiveType?: string }
    hardwareConcurrency?: number
    deviceMemory?: number
  }
  if (nav.connection?.saveData) return
  /* Weak devices keep every byte for the page they are on
     (performance order 2026-12-03): no speculative prefetch when the
     CPU/RAM is minimal or the link is 2G-class. Capable devices keep
     the instant in-site navigation this prefetch exists for. */
  if (typeof nav.hardwareConcurrency === 'number' && nav.hardwareConcurrency <= 2) return
  if (typeof nav.deviceMemory === 'number' && nav.deviceMemory <= 2) return
  const et = nav.connection?.effectiveType
  if (et === 'slow-2g' || et === '2g') return
  /* SEO batch 2026-12-16: PageSpeed showed about 180KiB unused JS and
     heavy main-thread work on every page. Prefetching every page's
     data chunk right after boot competes with the page being read, so
     it now waits for the first interaction or 15 seconds, whichever
     comes first. Appearance and content are unchanged; only the
     speculative downloads move later. */
  let started = false
  const start = () => {
    if (started) return
    started = true
    window.removeEventListener('pointerdown', start)
    window.removeEventListener('keydown', start)
    window.removeEventListener('touchstart', start)
    const idle =
      window.requestIdleCallback ??
      ((cb: () => void) => window.setTimeout(cb, 1200))
    idle(() => {
      for (const m of PAGES_META) {
        if (m.path !== '404.html') void loadPageData(m).catch(() => {})
      }
    })
  }
  window.addEventListener('pointerdown', start, { once: true, passive: true })
  window.addEventListener('keydown', start, { once: true })
  window.addEventListener('touchstart', start, { once: true, passive: true })
  window.setTimeout(start, 15000)
}

/* Which page-component chunk this route needs (mirrors the routing
   in App.tsx), so boot can fetch it in parallel with the page data
   and the first render never waits on a lazy chunk. */
function kindForRoute(): PageKind {
  if (!here) return 'notfound'
  const route = pagePath(here.path)
  if (route === '/' || route === '/en/') return 'home'
  if (route.endsWith('/tools/estimator/')) return 'estimator'
  if (route.endsWith('/tools/security-check/')) return 'security'
  if (route === '/services/' || route === '/en/services/') return 'services'
  if (route === '/contact/' || route === '/en/contact/') return 'contact'
  return 'page'
}

async function boot() {
  try {
    await Promise.all([loadPageData(here ?? notFound), loadPageComponent(kindForRoute())])
  } catch {
    /* The shell renders its placeholder; a reload can retry. */
  }
  const container = document.getElementById('root')!
  const tree = (
    <StrictMode>
      <App />
    </StrictMode>
  )
  /* Hydrate, never re-render (load-jumble fix, 2026-12-03): the
     prerendered DOM IS the page, the reader has been looking at it
     since the first paint. The old createRoot() call threw that DOM
     away and rebuilt the whole tree the moment the bundle landed,
     so the hero entrance replayed, every section repainted and the
     layout lurched mid-load (owner report: "the page refreshes
     several times, things get messed up"). With the caches primed
     above, the first client render matches the server tree node for
     node, so hydration adopts the visible DOM in place: no second
     render, no replayed animations, no repaint. The dev server has
     no prerendered content, so it keeps the plain createRoot path. */
  if (container.childElementCount > 0) {
    hydrateRoot(container, tree)
  } else {
    createRoot(container).render(tree)
  }
  prefetchRest()
}

void boot()
