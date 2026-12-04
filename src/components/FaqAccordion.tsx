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
   removal.

   Hover-to-open (owner order 2026-12-04: «وقتی موسم رفت رو سوالات خودش
   جوابشو پایین بیاره»): on devices with a fine pointer, moving the
   mouse over a question opens that item (single mode, so the previous
   one closes) with the component's own glide. The accordion is
   controlled from here so hover and click drive the same state; click
   still toggles (that is the only path on touch, where the hover
   handler stays inert), and the core's keyboard support is untouched. */
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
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
  const [open, setOpen] = useState<string[]>([])
  const wrapRef = useRef<HTMLDivElement>(null)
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
  const onMouseOver = (e: React.MouseEvent) => {
    /* Fine pointers only: on touch, a tap also fires mouseover before
       the click, and opening here would make that click toggle the item
       shut again. */
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return
    const wrap = wrapRef.current
    if (!wrap) return
    const trigger = (e.target as HTMLElement).closest?.('.dissolve-accordion-trigger')
    if (!trigger || !wrap.contains(trigger)) return
    const triggers = wrap.querySelectorAll('.dissolve-accordion-trigger')
    const idx = Array.prototype.indexOf.call(triggers, trigger)
    const value = items[idx]?.value
    if (value !== undefined) setOpen((cur) => (cur[0] === value ? cur : [value]))
  }
  return (
    <div ref={wrapRef} onMouseOver={onMouseOver}>
      <Accordion className="dadmor-faq" items={items} value={open} onValueChange={setOpen} />
    </div>
  )
}
