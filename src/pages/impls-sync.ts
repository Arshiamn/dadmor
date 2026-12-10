/* Page components, synchronous flavour, used by the SSR build only.
   The prerenderer renders with renderToString, which cannot await
   lazy chunks, so the server bundle holds every page component
   eagerly (its size never reaches a browser) behind the same cache
   interface the client flavour exposes. The client build resolves
   '#page-impls' to impls-lazy.ts instead (see vite.config.ts). */
import type { ComponentType } from 'react'
import Home from './Home'
import Page, { NotFound } from './Page'
import { EstimatorPage, SecurityPage, ServicesPage } from './ToolPage'
import ContactWorld from './ContactWorld'

export type PageKind = 'home' | 'page' | 'notfound' | 'estimator' | 'security' | 'services' | 'contact'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyComponent = ComponentType<any>

const COMPONENTS: Record<PageKind, AnyComponent> = {
  home: Home,
  page: Page,
  notfound: NotFound,
  estimator: EstimatorPage,
  security: SecurityPage,
  services: ServicesPage,
  contact: ContactWorld,
}

export function getCachedPageComponent(kind: PageKind): AnyComponent | null {
  return COMPONENTS[kind]
}

export function loadPageComponent(kind: PageKind): Promise<AnyComponent> {
  return Promise.resolve(COMPONENTS[kind])
}
