import { renderToString } from 'react-dom/server'
import App from './App'
import { registerPageData, type PageData } from './lib/site'

/* The prerenderer renders synchronously, so it registers every page's
   full data up front (this eager glob lives only in the server bundle;
   the client loads one page chunk at a time — see lib/site.ts). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const pageModules = import.meta.glob<any>('./data/pages/*.json', { eager: true })
for (const m of Object.values(pageModules)) {
  registerPageData((m.default ?? m) as PageData)
}
const cmsPageModules = import.meta.glob<any>('./data/articles-cms/*.json', { eager: true })
for (const m of Object.values(cmsPageModules)) {
  registerPageData((m.default ?? m) as PageData)
}

export function render(url: string): string {
  return renderToString(<App ssrLocation={url} />)
}
