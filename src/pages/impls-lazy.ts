/* Page components, lazy flavour, used by the client build only.
   Each route family is its own chunk, so a visitor downloads only the
   components for the page they are on (performance order 2026-12-03):
   the home hero + canvas wiring, the three tool apps and the generic
   page renderer no longer ride in the shared bundle.
   The components are resolved through a small cache, NOT React.lazy:
   boot (main.tsx) awaits loadPageComponent() for the landing route in
   parallel with the page data, so the first render is complete and
   synchronous, a Suspense fallback here would blank the prerendered
   main for a frame and hand back every layout-shift point the split
   was meant to save. Later navigations load through the same cache
   behind the shell's existing empty-main placeholder. The server
   build resolves '#page-impls' to impls-sync.ts (see vite.config.ts). */
import type { ComponentType } from 'react'

export type PageKind = 'home' | 'page' | 'notfound' | 'estimator' | 'security' | 'services' | 'contact'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyComponent = ComponentType<any>

const cache = new Map<PageKind, AnyComponent>()
const pending = new Map<PageKind, Promise<AnyComponent>>()

function load(kind: PageKind): Promise<AnyComponent> {
  const hit = cache.get(kind)
  if (hit) return Promise.resolve(hit)
  let p = pending.get(kind)
  if (!p) {
    p = (async () => {
      let comp: AnyComponent
      if (kind === 'home') {
        comp = (await import('./Home')).default
      } else if (kind === 'contact') {
        comp = (await import('./ContactWorld')).default
      } else if (kind === 'estimator' || kind === 'security' || kind === 'services') {
        const m = await import('./ToolPage')
        comp = kind === 'estimator' ? m.EstimatorPage : kind === 'security' ? m.SecurityPage : m.ServicesPage
      } else {
        const m = await import('./Page')
        comp = kind === 'notfound' ? m.NotFound : m.default
      }
      cache.set(kind, comp)
      return comp
    })()
    pending.set(kind, p)
    /* A settled promise must not stay in the pending map (bug fix
       2026-12-04): a REJECTED import left here poisoned the route for
       the whole session, one failed Home chunk at logo-click time
       made every later visit to the homepage render an empty main
       (navbar + footer only) until a full reload, because callers
       kept being handed the same cached rejection. */
    p.then(
      () => {
        if (pending.get(kind) === p) pending.delete(kind)
      },
      () => {
        if (pending.get(kind) === p) pending.delete(kind)
      },
    )
  }
  return p
}

export function getCachedPageComponent(kind: PageKind): AnyComponent | null {
  return cache.get(kind) ?? null
}

export function loadPageComponent(kind: PageKind): Promise<AnyComponent> {
  return load(kind).catch(() =>
    /* One retry: the failed attempt cleared its pending entry above,
       so this is a genuinely fresh import, not the cached rejection.
       If the retry also fails, the rejection propagates, the shell
       (App.tsx) falls back to a full document navigation to the
       target route, the path that already works. The old behaviour
       (resolving to a null-render component) mounted an empty body
       with no error and no way back. */
    load(kind),
  )
}
