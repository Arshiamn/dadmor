import { useEffect, useRef } from 'react'
import type { Lang } from '../lib/site'

const LABEL: Record<Lang, string> = {
  fa: 'رفتن به فرم تماس',
  en: 'Go to Contact Form',
}

/** The supplied lion states are layered into a single button background composition. */
export default function HomeLionContactCta({
  href,
  lang,
}: {
  href: string
  lang: Lang
}) {
  const ref = useRef<HTMLAnchorElement>(null)

  /* Mouth-stays-open fix (owner report 2026-12-03): the open-mouth state
     is CSS :hover/:focus-visible/:active. The tap that navigates to the
     contact page leaves this link focused (and, on touch browsers,
     sticky-hovered); when the visitor comes BACK, the browser restores
     the page from the back/forward cache with that state still on, so
     the lion's mouth hangs open. On a cache restore, force the closed
     state (.cta-reset in v5.css) and drop focus; the reset lifts at the
     next genuine interaction with the button. */
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const onShow = (e: PageTransitionEvent) => {
      if (!e.persisted) return
      el.classList.add('cta-reset')
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
      const clear = () => el.classList.remove('cta-reset')
      el.addEventListener('pointerenter', clear, { once: true })
      el.addEventListener('focus', clear, { once: true })
    }
    window.addEventListener('pageshow', onShow)
    return () => window.removeEventListener('pageshow', onShow)
  }, [])

  return (
    <a
      ref={ref}
      className="contact-lion-cta"
      href={href}
      dir={lang === 'fa' ? 'rtl' : 'ltr'}
      onClick={(e) => {
        // Never carry focus into the navigation: a focused link is what
        // the back/forward cache revives with its mouth open.
        e.currentTarget.blur()
      }}
    >
      <span className="contact-lion-composition" aria-hidden="true">
        <span className="contact-lion-art">
          <span className="contact-lion-state contact-lion-closed" />
          <span className="contact-lion-state contact-lion-open" />
        </span>
      </span>
      <svg
        className="contact-lion-arrow"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        focusable="false"
      >
        <path d="M5 12h14m-7-7 7 7-7 7" />
      </svg>
      <span className="contact-lion-label">{LABEL[lang]}</span>
    </a>
  )
}
