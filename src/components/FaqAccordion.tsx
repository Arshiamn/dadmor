/* FAQ presentation — the Dissolve accordion on every Q&A section
   (owner order 2026-12-04: the dissolve.rselmi.com accordion component
   «برای بخش سوالات و کلا هرجای سایت که سوال بود و سوال جواب میدیم»).

   The Dissolve core builds its DOM in the browser (its React wrapper
   renders an empty host until mount), so a naive swap would empty the
   prerendered pages: the FAQ answers on the home page and in articles
   are part of the served HTML today and crawlers read them there.
   This wrapper keeps that contract — the server render (and no-JS, and
   the first client render, so hydration matches) is a static list with
   every question and answer in the HTML; once mounted, a layout effect
   swaps in the live accordion. Visual collapse only, never content
   removal. */
import { useEffect, useLayoutEffect, useState, type ReactNode } from 'react'
import { Accordion } from './dissolve/accordion'

export type FaqEntry = {
  value: string
  title: string
  content: ReactNode
}

const useIsoLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect

export default function FaqAccordion({
  items,
  titleAs = 'h3',
}: {
  items: FaqEntry[]
  /* The FAQ page and service pages carried their questions as h2 (the
     R-39 heading-level fix); the static fallback keeps the same level
     so the served heading structure does not move. */
  titleAs?: 'h2' | 'h3'
}) {
  const [live, setLive] = useState(false)
  useIsoLayoutEffect(() => {
    setLive(true)
  }, [])
  if (!live) {
    const Title = titleAs
    return (
      <div className="faq-static">
        {items.map((it) => (
          <div className="faq-static-item" key={it.value}>
            <Title className="faq-static-q">{it.title}</Title>
            <div className="faq-static-a">{it.content}</div>
          </div>
        ))}
      </div>
    )
  }
  return <Accordion className="dadmor-faq" items={items} />
}
