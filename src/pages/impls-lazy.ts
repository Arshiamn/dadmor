/* Page components, lazy flavour — used by the client build only.
   Each route family is its own chunk, so a visitor downloads only the
   components for the page they are on (performance order 2026-12-03):
   the home hero + canvas wiring, the three tool apps and the generic
   page renderer no longer ride in the shared bundle.
   The components are resolved through a small cache, NOT React.lazy:
   boot (main.tsx) awaits loadPageComponent() for the landing route in
   parallel with the page data, so the first render is complete and
   synchronous — a Suspense fallback here would blank the prerendered
   main for a frame and hand back every layout-shift point the split
   was meant to save. Later navigations load through the same cache
   behind the shell's existing empty-main placeholder. The server
   build resolves '#page-impls' to impls-sync.ts (see vite.config.ts). */
import type { ComponentType } from 'react'

export type PageKind = 'home' | 'page' | 'notfound' | 'estimator' | 'security' | 'services'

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
  }
  return p
}

export function getCachedPageComponent(kind: PageKind): AnyComponent | null {
  return cache.get(kind) ?? null
}

export function loadPageComponent(kind: PageKind): Promise<AnyComponent> {
  return load(kind).catch(
    () =>
      // A failed chunk leaves the shell's placeholder up; a reload can
      // retry. Resolve to a null-render so callers never hang.
      (() => null) as AnyComponent,
  )
}
