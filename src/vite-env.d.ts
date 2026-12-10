/// <reference types="vite/client" />

declare module 'virtual:dadmor-pages-manifest' {
  import type { PageMeta } from './lib/site'
  const metas: PageMeta[]
  export default metas
}

/* The page-component registry (src/pages/registry.ts). vite.config.ts
   aliases this specifier to impls-lazy.ts in the client build and to
   impls-sync.ts in the SSR build; the interface is the same either
   way: a per-route-kind component cache that boot primes before the
   first render. */
declare module '#page-impls' {
  import type { ComponentType } from 'react'
  export type PageKind = 'home' | 'page' | 'notfound' | 'estimator' | 'security' | 'services' | 'contact'
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  export function getCachedPageComponent(kind: PageKind): ComponentType<any> | null
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  export function loadPageComponent(kind: PageKind): Promise<ComponentType<any>>
}
