/* Page-component registry. Importers see one module; the build picks
   the flavour: the client build gets lazy per-route chunks
   (impls-lazy.ts), the SSR build gets the synchronous components the
   prerenderer needs (impls-sync.ts). The alias lives in vite.config.ts
   and the shared types in vite-env.d.ts. */
export * from '#page-impls'
