/// <reference types="vite/client" />

declare module 'virtual:dadmor-pages-manifest' {
  import type { PageMeta } from './lib/site'
  const metas: PageMeta[]
  export default metas
}
