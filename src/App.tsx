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
import { startInkTransition, type InkTransition } from './lib/ink-overlay'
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
  const isContact = route === '/contact/' || route === '/en/contact/'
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
            : isContact
              ? 'contact'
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

  // 2026-12-10 (ink rebuild): the theme change is an ink spread from
  // the toggle button, rebuilt on a 2D canvas with no snapshot of the
  // page and no WebGL2 (src/lib/ink-overlay.ts). The look is the
  // 2026-12-08 ink-bleed port's (warped-fbm blob, lobes, tendrils,
  // fibre edge, pigment rim), the mechanism is new: a fullscreen
  // overlay of the new theme's background colour spreads for 400 ms,
  // the live DOM flips theme exactly at the midpoint under the fully
  // opaque overlay, and the overlay fades out over 400 ms. Total
  // 800 ms, starting the instant the toggle is clicked. History: the
  // old port morphed between two html2canvas snapshots in a WebGL2
  // shader; its captures froze the main thread, replayed stale
  // transient UI, left the page half-themed, and did nothing visible
  // for ~0.9 s, so Direction 1 (2026-12-09) deleted it and put a
  // circular View Transition reveal in its place. The circle is now
  // replaced by the ink overlay, which is the only visible effect;
  // there is no View Transition in the theme flip any more, so no
  // snapshot is ever taken and iPhone Safari needs nothing special.
  // The wave itself is NOT deleted: it is preserved verbatim in
  // src/styles/wave-theme-transition.preserved.css.
  // v33: double-click race fix, the 1500/2000ms timers were never
  // stored or cleared, so toggling twice within ~2s let the FIRST
  // toggle's safety net fire after the second toggle and revert the
  // theme. Every toggle now clears the previous timers, so only the
  // latest toggle's safety net can run. The `next` theme is read from
  // the live DOM attribute (set synchronously by apply()), not from
  // React state, so rapid clicks can never compute a stale target.
  // v34 (2026-12-04): second-click jump fix, kept for the ink
  // overlay. A click landing while ink is spreading must NOT start a
  // second overlay: the running spread would be torn down mid-flight
  // and the theme would flash bare until the new spread is ready.
  // Now a mid-spread click only flips a pending flag; when the
  // running spread settles, one queued toggle runs with its own full
  // ink spread. settleFlip also clears the timers, so a late safety
  // net can never act after a normal settle.
  const themeTimers = useRef<ReturnType<typeof setTimeout>[]>([])
  const themeFlipInFlight = useRef(false)
  const themeFlipPending = useRef(false)
  const themeFlipGen = useRef(0)
  const inkCtl = useRef<InkTransition | null>(null)
  const toggleTheme = () => {
    if (themeFlipInFlight.current) {
      themeFlipPending.current = !themeFlipPending.current
      return
    }
    // Close transient UI (mobile menu / mega panel / search) before the
    // flip (2026-12-09 hero bug fix). The header listens for this event;
    // closing first keeps the menu from covering the ink spread.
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
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      apply()
      return
    }
    // Ink spread origin: the toggle button itself (its centre, in
    // viewport px), like the old wave that spread from the toggle icon.
    // Falls back to the viewport centre if the button is not found.
    const toggleBtn = document.querySelector('.theme-toggle')
    const origin = toggleBtn
      ? (() => {
          const r = toggleBtn.getBoundingClientRect()
          return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
        })()
      : { x: window.innerWidth / 2, y: window.innerHeight / 2 }
    // v34: mark the transition in flight and wire the settle hook that
    // releases the guard and runs one queued flip, if any. The
    // generation counter keeps a stale settle / safety net from acting
    // on a newer transition. Every timer below re-checks the generation
    // before acting.
    const flipGen = ++themeFlipGen.current
    themeFlipInFlight.current = true
    const settleFlip = () => {
      if (themeFlipGen.current !== flipGen) return
      themeTimers.current.forEach(clearTimeout)
      themeTimers.current = []
      themeFlipInFlight.current = false
      if (themeFlipPending.current) {
        themeFlipPending.current = false
        toggleTheme()
      }
    }
    // v33 race fix: clear any timers from a previous toggle first, so a
    // stale safety net can never revert this toggle.
    themeTimers.current.forEach(clearTimeout)
    themeTimers.current = []
    themeTimers.current.push(
      window.setTimeout(() => {
        // 1500ms safety net: if the ink spread somehow never settles,
        // release the guard here so the toggle can never get stuck.
        // Bumping the generation invalidates a spread that has not
        // settled yet.
        if (themeFlipGen.current !== flipGen) return
        themeFlipGen.current++
        inkCtl.current?.cancel()
        inkCtl.current = null
        if (document.documentElement.getAttribute('data-theme') !== next) apply()
        document.documentElement.classList.remove('theme-fade')
        themeFlipInFlight.current = false
        if (themeFlipPending.current) {
          themeFlipPending.current = false
          toggleTheme()
        }
      }, 1500),
    )
    // Ink overlay: the only visible effect. The flip happens exactly
    // at the midpoint of the 800ms animation, under the fully opaque
    // overlay, and the overlay fades onto the flipped page.
    const ink = startInkTransition({
      origin,
      to: next,
      onFlip: apply,
      onDone: () => {
        inkCtl.current = null
        settleFlip()
      },
    })
    if (ink) {
      inkCtl.current = ink
      return
    }
    // No 2D canvas: the 0.45s CSS colour fade (html.theme-fade,
    // legacy.css). Reduced motion never reaches here (instant apply
    // above).
    const root = document.documentElement
    root.classList.add('theme-fade')
    apply()
    window.setTimeout(() => {
      root.classList.remove('theme-fade')
      settleFlip()
    }, 480)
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
