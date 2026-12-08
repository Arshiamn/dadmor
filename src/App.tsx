/* dadmor v5 — React rebuild. Dark-first NEON FIELD, FA root + /en/,
   35 pages prerendered to static HTML (see scripts/prerender.mjs). */
import { useEffect, useLayoutEffect, useRef, useState, type ComponentType } from 'react'
import { BrowserRouter, useLocation, StaticRouter } from 'react-router-dom'
import {
  PAGES_META,
  pagePath,
  metaForRoute,
  getCachedPageData,
  loadPageData,
  type Lang,
  type PageData,
} from './lib/site'
import { useGlitchScheduler } from './lib/glitch'
import { useScrollStory, scrollToTopImmediate } from './lib/scroll-story'
import { getLenis } from './lib/lenis-ref'
import { useWorkGalleries } from './lib/work-gallery'
import { Header, Footer } from './components/Chrome'
import Cursor from './components/Cursor'
import { getCachedPageComponent, loadPageComponent, type PageKind } from './pages/registry'

type Theme = 'dark' | 'light'

/* Load-failure recovery (bug fix 2026-12-04): when a route's data or
   component chunk has failed even after the loaders' retry, fall back
   to a full document navigation to the same route — the prerendered
   page then loads fresh (a clean module map, and the current chunk
   names after a deploy), which is the path that already works. The
   fallback is guarded to once per route per session so a permanently
   broken chunk cannot loop the reload, and the guard clears on the
   next successful load of that route. */
const NAV_FALLBACK_KEY = 'dadmor-nav-fallback'

function fallbackToDocument(pathname: string): void {
  try {
    if (sessionStorage.getItem(NAV_FALLBACK_KEY) === pathname) return
    sessionStorage.setItem(NAV_FALLBACK_KEY, pathname)
  } catch {
    return
  }
  window.location.assign(pathname)
}

function clearNavFallback(pathname: string): void {
  try {
    if (sessionStorage.getItem(NAV_FALLBACK_KEY) === pathname) {
      sessionStorage.removeItem(NAV_FALLBACK_KEY)
    }
  } catch {
    /* storage unavailable — nothing to clear */
  }
}

/* Layout effect on the client, plain effect in the server bundle
   (renderToString would warn about the layout variant). Used once,
   for the theme sync below. */
const useIsoLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect

function Shell() {
  const loc = useLocation()
  /* The initial theme state is ALWAYS the server's ('dark'), so the
     hydration render matches the prerendered tree node for node even
     for a returning light-theme reader. The visual theme itself is
     already correct before React runs — the pre-paint script in
     index.html set data-theme and the CSS keys off the attribute —
     so this state only drives the toggle icon and the canvas palette;
     the layout effect below syncs it from the attribute the moment
     hydration commits, before the next paint. */
  const [theme, setTheme] = useState<Theme>('dark')
  useIsoLayoutEffect(() => {
    const t = document.documentElement.getAttribute('data-theme')
    setTheme(t === 'light' ? 'light' : 'dark')
  }, [])

  const meta = metaForRoute(loc.pathname)
  const lang: Lang = meta?.lang ?? (loc.pathname.startsWith('/en') ? 'en' : 'fa')

  /* Page data loads per route now (performance, 2026-12-03): the shell
     renders from the metadata immediately (header, footer, title), and
     the page body swaps in when its data chunk lands — from the cache
     when the prerenderer or an earlier visit already loaded it. The
     effect hooks key on contentPath, which only advances once the new
     page's content is actually in the DOM, so the scroll story, the
     glitch scheduler and the work galleries always set up against the
     real page, never against the loading placeholder. */
  const notFoundMeta = PAGES_META.find((p) => p.path === '404.html')!
  const targetMeta = meta ?? notFoundMeta
  const [pageData, setPageData] = useState<PageData | null>(
    () => getCachedPageData(targetMeta.path) ?? null,
  )
  useEffect(() => {
    let on = true
    const hit = getCachedPageData(targetMeta.path)
    if (hit) {
      setPageData(hit)
      return
    }
    setPageData(null)
    let attempt = 0
    const tryLoad = () => {
      loadPageData(targetMeta)
        .then((d) => {
          if (!on) return
          clearNavFallback(loc.pathname)
          setPageData(d)
        })
        .catch(() => {
          if (!on) return
          /* One retry, then the document-navigation fallback above:
             a failed data chunk must not leave the empty-main
             placeholder up for the rest of the visit. */
          attempt += 1
          if (attempt < 2) {
            tryLoad()
            return
          }
          fallbackToDocument(loc.pathname)
        })
    }
    tryLoad()
    return () => {
      on = false
    }
  }, [loc.pathname, targetMeta])

  /* Page components load per route too (pages/registry.ts): the same
     cache pattern as the data. Boot primes the landing route, so the
     first render is complete; on later navigations the body swaps in
     when BOTH the data and the component chunk have landed.
     contentPath only advances once the real content is in the DOM
     (data + component), so the effect hooks below always set up
     against the real page, never against the loading placeholder. */
  const route = pagePath(targetMeta.path)
  const isHome = route === '/' || route === '/en/'
  const isEstimator = route.endsWith('/tools/estimator/')
  const isSecurity = route.endsWith('/tools/security-check/')
  const isServices = route === '/services/' || route === '/en/services/'
  const kind: PageKind = !meta
    ? 'notfound'
    : isHome
      ? 'home'
      : isEstimator
        ? 'estimator'
        : isSecurity
          ? 'security'
          : isServices
            ? 'services'
            : 'page'
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [PageComp, setPageComp] = useState<ComponentType<any> | null>(() => getCachedPageComponent(kind))
  useEffect(() => {
    const hit = getCachedPageComponent(kind)
    if (hit) {
      // The component is a function: setState would call it as an
      // updater, so it must be wrapped to be stored as the value.
      setPageComp(() => hit)
      return
    }
    setPageComp(null)
    let on = true
    loadPageComponent(kind)
      .then((c) => {
        if (!on) return
        clearNavFallback(loc.pathname)
        setPageComp(() => c)
      })
      .catch(() => {
        /* The loader already retried the import once; a second
           failure goes to the document-navigation fallback instead
           of leaving an empty main up. */
        if (on) fallbackToDocument(loc.pathname)
      })
    return () => {
      on = false
    }
  }, [kind])
  const [contentPath, setContentPath] = useState('')
  useEffect(() => {
    if (pageData && PageComp) setContentPath(loc.pathname)
  }, [pageData, PageComp, loc.pathname])

  useGlitchScheduler(contentPath)
  useScrollStory(contentPath)
  useWorkGalleries(contentPath, lang)

  /* The scroll reset below is for SPA navigations. On the FIRST run
     (the hydration commit) it must not fire: the reader may already
     be scrolling the prerendered page while the bundle lands, and
     yanking them back to the top mid-scroll reads as another
     "refresh" (measured in the load repro, 2026-12-03). */
  const firstRun = useRef(true)
  useEffect(() => {
    document.documentElement.lang = lang
    document.documentElement.dir = lang === 'fa' ? 'rtl' : 'ltr'
    if (meta) document.title = meta.title
    if (firstRun.current) {
      firstRun.current = false
      return
    }
    if (loc.hash) {
      const el = document.getElementById(loc.hash.slice(1))
      if (el) {
        // let the route render first, then scroll to the anchor
        window.setTimeout(() => {
          const lenis = getLenis()
          if (lenis) lenis.scrollTo(el, { immediate: false })
          else el.scrollIntoView()
        }, 100)
        return
      }
    }
    scrollToTopImmediate()
  }, [loc.pathname, loc.hash, lang, meta])

  // 2026-12-08 (ink-bleed): the owner ordered the theme-change wave
  // REPLACED by an ink-bleed transition (same View Transition, same
  // 1400ms, same origin at the toggle icon — only the visual changed:
  // the new theme now spreads as an irregular ink blot with a violet
  // pigment rim, via the dadmor-theme-ink keyframes and the noise
  // mask in legacy.css). This supersedes the
  // v32 'wave MUST be there' order FOR THE THEME-CHANGE EFFECT ONLY.
  // The wave is NOT deleted: it is preserved verbatim in
  // src/styles/wave-theme-transition.preserved.css — to restore it,
  // re-import that file's rules into legacy.css and swap theme-ink /
  // --ink-x / --ink-y back to theme-anim / --wave-x / --wave-y here.
  // v32 (2026-11-06): the wave animation is RESTORED per owner order
  // ('the wave animation of the colour change MUST be there'). v31
  // removed it (instant swap) because the View Transition snapshot of
  // the WebGL canvas froze the page and iOS Safari reloaded it — but
  // the owner loves the wave (it spreads from the toggle icon) and
  // accepts that it may still flicker/reload on his own iPhone Safari.
  // It is most likely a Safari/iOS-only issue: desktop browsers handle
  // the transition fine. So the v30 wave is back, unchanged.
  // v33: double-click race fix — the 1500/2000ms timers were never
  // stored or cleared, so toggling twice within ~2s let the FIRST
  // toggle's 2000ms safety net fire after the second toggle and revert
  // the theme. Every toggle now clears the previous timers, so only
  // the latest toggle's safety net can run. The `next` theme is read
  // from the live DOM attribute (set synchronously by apply()), not
  // from React state, so rapid clicks can never compute a stale target.
  // Ink duration (1400ms), origin and preserveDrawingBuffer are
  // unchanged.
  const themeTimers = useRef<ReturnType<typeof setTimeout>[]>([])
  // v34 (2026-12-04): second-click jump fix. A click landing while the
  // ink is still spreading must NOT start a second view transition: the
  // browser tears the running transition down the instant the new one
  // starts (measured: VT1 finished at the second click, its 1400ms ink
  // ~40% shown), flashes the bare intermediate theme until the new
  // transition is ready, then restarts the ink from zero — the visible
  // "jump". It also fixes the residual stale-read race: apply() runs
  // inside the VT update callback, which lands 200-500ms after the
  // click on this heavy page, so a fast second click read the OLD
  // data-theme and computed the same target as the first click (two
  // clicks from dark ended on light). Now a mid-ink click only flips
  // a pending flag; when the running transition settles, one queued
  // toggle runs with its own full ink spread. The ink itself (CSS keyframes,
  // 1400ms, origin from the toggle button) is untouched.
  const themeVtInFlight = useRef(false)
  const themeFlipPending = useRef(false)
  const themeVtGen = useRef(0)
  const toggleTheme = () => {
    if (themeVtInFlight.current) {
      themeFlipPending.current = !themeFlipPending.current
      return
    }
    const current: Theme =
      document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark'
    const next: Theme = current === 'dark' ? 'light' : 'dark'
    const apply = () => {
      setTheme(next)
      document.documentElement.setAttribute('data-theme', next)
      try {
        localStorage.setItem('dadmor-theme', next)
      } catch {
        /* storage unavailable — theme still applies for this visit */
      }
    }
    const doc = document as Document & {
      startViewTransition?: (cb: () => void) => { ready: Promise<void>; finished: Promise<void> }
    }
    if (doc.startViewTransition && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      try {
        // The ink spreads from the toggle button itself (--ink-x /
        // --ink-y from its centre). 1400ms, gentler deceleration.
        // --ink-r-end is the farthest-corner distance in px: the ink
        // radius the keyframes in legacy.css animate --ink-r to, so
        // the spread always covers the viewport from any origin. The
        // 1.3x covers the blob's shortest lobe (0.83x in legacy.css):
        // even the shortest lobe must reach the farthest corner.
        const toggleBtn = document.querySelector('.theme-toggle')
        if (toggleBtn) {
          const r = toggleBtn.getBoundingClientRect()
          const cx = r.left + r.width / 2
          const cy = r.top + r.height / 2
          const x = (cx / window.innerWidth) * 100
          const y = (cy / window.innerHeight) * 100
          document.documentElement.style.setProperty('--ink-x', `${x.toFixed(1)}%`)
          document.documentElement.style.setProperty('--ink-y', `${y.toFixed(1)}%`)
          const maxDist =
            Math.max(
              Math.hypot(cx, cy),
              Math.hypot(window.innerWidth - cx, cy),
              Math.hypot(cx, window.innerHeight - cy),
              Math.hypot(window.innerWidth - cx, window.innerHeight - cy),
            ) * 1.3 + 4
          document.documentElement.style.setProperty('--ink-r-end', `${maxDist.toFixed(1)}px`)
        }
        document.documentElement.classList.add('theme-ink')
        const vt = doc.startViewTransition(apply)
        // v34: mark the transition in flight and wire the settle hook
        // that releases the guard and runs one queued flip, if any.
        // The generation counter keeps a stale settle (an older
        // transition's finished / safety net) from releasing the guard
        // of a newer transition.
        const vtGen = ++themeVtGen.current
        themeVtInFlight.current = true
        const settleVt = () => {
          if (themeVtGen.current !== vtGen) return
          themeVtInFlight.current = false
          if (themeFlipPending.current) {
            themeFlipPending.current = false
            toggleTheme()
          }
        }
        vt.finished.then(settleVt, settleVt)
        // Do NOT remove theme-ink on vt.finished: it resolved at
        // ~800ms while the ink is 1400ms, which cut the ink off
        // mid-flight and flickered. Removed by timers instead: 1500ms
        // covers the 1400ms ink, and the 2000ms safety net re-applies
        // the theme if the transition stalled.
        // v33 race fix: clear any timers from a previous toggle first,
        // so a stale safety net can never revert this toggle.
        themeTimers.current.forEach(clearTimeout)
        themeTimers.current = []
        themeTimers.current.push(
          window.setTimeout(() => {
            document.documentElement.classList.remove('theme-ink')
          }, 1500),
        )
        themeTimers.current.push(
          window.setTimeout(() => {
            if (document.documentElement.getAttribute('data-theme') !== next) apply()
            document.documentElement.classList.remove('theme-ink')
            // v34 safety net for the guard itself: if this transition's
            // finished promise somehow never settled, release the guard
            // here so the toggle can never get stuck.
            settleVt()
          }, 2000),
        )
      } catch {
        themeTimers.current.forEach(clearTimeout)
        themeTimers.current = []
        // v34: never leave the in-flight guard stuck on the error path.
        themeVtGen.current++
        themeVtInFlight.current = false
        themeFlipPending.current = false
        document.documentElement.classList.remove('theme-ink')
        apply()
      }
    } else {
      apply()
    }
  }

  const dark = theme === 'dark'
  return (
    <>
      <Cursor />
      <Header lang={lang} theme={theme} onToggleTheme={toggleTheme} />
      {/* The page body renders once its data AND its component chunk
          are both in (see the registry note above); until then the
          same empty main the data loader has always used. */}
      {!pageData || !PageComp ? (
        <main aria-hidden="true" />
      ) : kind === 'notfound' ? (
        <PageComp page={pageData} />
      ) : kind === 'home' ? (
        <PageComp page={pageData} lang={meta!.lang} dark={dark} />
      ) : kind === 'estimator' || kind === 'security' ? (
        <PageComp page={pageData} />
      ) : kind === 'services' ? (
        <PageComp page={pageData} lang={meta!.lang} />
      ) : (
        <PageComp page={pageData} lang={meta!.lang} />
      )}
      <Footer lang={lang} />
      <div className="scroll-progress" data-progress aria-hidden="true" />
    </>
  )
}

export default function App({ ssrLocation }: { ssrLocation?: string }) {
  if (ssrLocation !== undefined) {
    return (
      <StaticRouter location={ssrLocation}>
        <Shell />
      </StaticRouter>
    )
  }
  return (
    <BrowserRouter>
      <Shell />
    </BrowserRouter>
  )
}
