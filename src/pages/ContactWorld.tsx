import type { Lang, PageData } from '../lib/site'
import Blocks from '../components/Blocks'

export default function ContactWorld({ page, lang }: { page: PageData; lang: Lang }) {
  return (
    <main>
      <Blocks blocks={page.blocks} lang={lang} />
    </main>
  )
}
