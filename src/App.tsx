/* dadmor v5, React rebuild. Dark-first NEON FIELD, FA root + /en/,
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
   to a full document navigation to the same route, the prerendered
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
    /* storage unavailable, nothing to clear */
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
     already correct before React runs, the pre-paint script in
     index.html set data-theme and the CSS keys off the attribute,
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
     the page body swaps in when its data chunk lands, from the cache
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

  // Ink-bleed warm-up (2026-12-08, idle timing 2026-12-09): the ink
  // module (GSAP + html2canvas) loads after first paint and pre-captures
  // both themes, so the first toggle morphs instantly instead of paying
  // two captures on click. Client-only effect, never runs during
  // SSR/prerender, and a dynamic import, so the ink chunk stays out of
  // the initial bundle. Warms on idle (requestIdleCallback, 2500ms
  // timeout backstop) instead of a fixed 1500ms timer, so the heavy
  // pre-capture never lands in the middle of first paint on a slow
  // machine; browsers without requestIdleCallback fall back to 800ms.
  useEffect(() => {
    const warm = () => {
      void import('./lib/ink-bleed/transition')
        .then((m) => m.initInkTransition())
        .catch(() => {})
    }
    const ric = (
      window as unknown as {
        requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number
        cancelIdleCallback?: (id: number) => void
      }
    ).requestIdleCallback
    if (typeof ric === 'function') {
      const id = ric(warm, { timeout: 2500 })
      return () => {
        const cancel = (
          window as unknown as { cancelIdleCallback?: (id: number) => void }
        ).cancelIdleCallback
        if (typeof cancel === 'function') cancel(id)
      }
    }
    const timer = window.setTimeout(warm, 800)
    return () => window.clearTimeout(timer)
  }, [])

  // 2026-12-08 (ink-bleed, faithful port): the owner ordered the
  // theme-change wave REPLACED by an ink-bleed transition, first as a
  // clip-path View Transition approximation (same 1400ms, same origin
  // at the toggle icon), which he REJECTED, then as a faithful port of
  // codemure-official/ink-bleed-theme-changer (MIT): a WebGL2 shader
  // morphing between html2canvas before/after snapshots, GSAP-driven,
  // 1400ms + 150ms fade, spreading from the toggle button with real
  // fluid tendrils, texture and a violet pigment rim
  // (src/lib/ink-bleed/). This supersedes the v32 'wave MUST be there'
  // order FOR THE THEME-CHANGE EFFECT ONLY. The wave is NOT deleted:
  // it is preserved verbatim in
  // src/styles/wave-theme-transition.preserved.css, to restore it,
  // re-import that file's rules into legacy.css and swap the morph
  // call below back to the wave.
  // v32 (2026-11-06): the wave animation is RESTORED per owner order
  // ('the wave animation of the colour change MUST be there'). v31
  // removed it (instant swap) because the View Transition snapshot of
  // the WebGL canvas froze the page and iOS Safari reloaded it, but
  // the owner loves the wave (it spreads from the toggle icon) and
  // accepts that it may still flicker/reload on his own iPhone Safari.
  // It is most likely a Safari/iOS-only issue: desktop browsers handle
  // the transition fine. So the v30 wave is back, unchanged.
  // v33: double-click race fix, the 1500/2000ms timers were never
  // stored or cleared, so toggling twice within ~2s let the FIRST
  // toggle's 2000ms safety net fire after the second toggle and revert
  // the theme. Every toggle now clears the previous timers, so only
  // the latest toggle's safety net can run. The `next` theme is read
  // from the live DOM attribute (set synchronously by apply()), not
  // from React state, so rapid clicks can never compute a stale target.
  // Ink duration (1400ms) and origin are unchanged; the mechanism is
  // now the WebGL2 morph (see the 2026-12-08 note above), not the
  // View Transition.
  const themeTimers = useRef<ReturnType<typeof setTimeout>[]>([])
  // v34 (2026-12-04): second-click jump fix. A click landing while the
  // ink is still spreading must NOT start a second view transition: the
  // browser tears the running transition down the instant the new one
  // starts (measured: VT1 finished at the second click, its 1400ms ink
  // ~40% shown), flashes the bare intermediate theme until the new
  // transition is ready, then restarts the ink from zero, the visible
  // "jump". It also fixes the residual stale-read race: apply() used to
  // run inside the VT update callback, which landed 200-500ms after the
  // click on this heavy page, so a fast second click read the OLD
  // data-theme and computed the same target as the first click (two
  // clicks from dark ended on light). Now a mid-ink click only flips
  // a pending flag; when the running morph settles, one queued toggle
  // runs with its own full ink spread. (2026-12-08 port: apply() now
  // runs synchronously inside the morph's own task, overlay and flipped
  // DOM hit the screen together, so the stale-read race is gone at the
  // source; the queue stays as the mid-morph discipline.)
  const themeVtInFlight = useRef(false)
  const themeFlipPending = useRef(false)
  const themeVtGen = useRef(0)
  const toggleTheme = () => {
    if (themeVtInFlight.current) {
      themeFlipPending.current = !themeFlipPending.current
      return
    }
    // Close transient UI (mobile menu / mega panel / search) before the
    // morph starts: a snapshot baked with one open would replay it
    // through the whole 1.4 s spread (2026-12-09 hero bug fix). The
    // header listens for this event; the snapshot cache key (capture.ts
    // layoutKey) also carries the transient state, so even a snapshot
    // taken while one was open can never validate after it closes.
    window.dispatchEvent(new CustomEvent('dadmor:close-transient-ui'))
    const current: Theme =
      document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark'
    const next: Theme = current === 'dark' ? 'light' : 'dark'
    const apply = () => {
      setTheme(next)
      document.documentElement.setAttribute('data-theme', next)
      try {
        localStorage.setItem('dadmor-theme', next)
      } catch {
        /* storage unavailable, theme still applies for this visit */
      }
    }
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      // The ink spreads from the toggle button itself (its centre, in
      // viewport px, the morph origin). 1400ms spread + 150ms fade.
      const toggleBtn = document.querySelector('.theme-toggle')
      const origin = toggleBtn
        ? (() => {
            const r = toggleBtn.getBoundingClientRect()
            return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
          })()
        : undefined
      // v34: mark the transition in flight and wire the settle hook
      // that releases the guard and runs one queued flip, if any.
      // The generation counter keeps a stale settle (an older
      // transition's onDone / watchdog / safety net) from releasing the
      // guard of a newer transition, and keeps a morph that starts
      // after the safety net fired from running at all. Every timer
      // below re-checks the generation before acting, for the same
      // reason: the morph starts asynchronously (dynamic import), so a
      // timer armed by toggle N can fire after toggle N+1 has started.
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
      // The ink module is dynamically imported (client-only, after
      // first paint, see the init effect below): GSAP + html2canvas
      // must never sit in the initial bundle or the server bundle.
      // The same promise feeds the watchdog and the safety net.
      const inkModule = import('./lib/ink-bleed/transition')
      // v33 race fix: clear any timers from a previous toggle first,
      // so a stale safety net can never revert this toggle.
      themeTimers.current.forEach(clearTimeout)
      themeTimers.current = []
      themeTimers.current.push(
        window.setTimeout(() => {
          // 1500ms watchdog: the spread tween completes at 1400ms and
          // only the 150ms fade is running now, force-finish only if
          // the spread itself is somehow still running (GSAP stalled).
          if (themeVtGen.current !== vtGen) return
          void inkModule
            .then((m) => {
              if (themeVtGen.current !== vtGen) return
              m.getInkTransition()?.forceFinishIfStuck()
            })
            .catch(() => {})
        }, 1500),
      )
      themeTimers.current.push(
        window.setTimeout(() => {
          // 2000ms safety net: if the morph's onDone somehow never
          // fired, release the guard here so the toggle can never get
          // stuck. If a morph is actually running, its onDone settles,
          // do not cut in. Bumping the generation invalidates a morph
          // that has not started yet.
          if (themeVtGen.current !== vtGen) return
          const release = () => {
            themeVtGen.current++
            if (document.documentElement.getAttribute('data-theme') !== next) apply()
            themeVtInFlight.current = false
            if (themeFlipPending.current) {
              themeFlipPending.current = false
              toggleTheme()
            }
          }
          void inkModule
            .then((m) => {
              if (themeVtGen.current !== vtGen) return
              if (!m.getInkTransition()?.isAnimating) release()
            })
            .catch(() => {
              if (themeVtGen.current !== vtGen) return
              release()
            })
        }, 2000),
      )
      void inkModule
        .then((m) => {
          if (themeVtGen.current !== vtGen) return
          const ink = m.getInkTransition() ?? m.initInkTransition()
          if (!ink) throw new Error('ink init failed')
          // WebGL morph when snapshots are warm, else the 0.45s CSS
          // cross-fade inside the same module; reduced motion never
          // reaches here (instant apply in the else branch below).
          ink.toggle({ point: origin, apply, onDone: settleVt })
        })
        .catch(() => {
          themeTimers.current.forEach(clearTimeout)
          themeTimers.current = []
          // v34: never leave the in-flight guard stuck on the error path.
          themeVtGen.current++
          themeVtInFlight.current = false
          themeFlipPending.current = false
          apply()
        })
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
