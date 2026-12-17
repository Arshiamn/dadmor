/* Site chrome: sticky glass header + footer, built as React from the
   extracted v4 chrome (exact labels/links). The HUD corner brackets are
   NOT rendered (v4 bug B8, the stray L-shaped lines). */

import { lazy, Suspense, useEffect, useRef, useState, type DetailedHTMLProps, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { CHROME, CONTACT, CTA_ESTIMATOR, NAV, SERVICES_MEGA, THEME_LABELS, metaForRoute, otherLangPath, type Lang } from '../lib/site'
import { LionIcon, LionWordmark } from './Lion'

const COPYRIGHT_YEAR = new Date().getFullYear()

/* The <plucked-underline> custom element (microinteractions.dev
   plucked underline, ported 2026-12-04): wraps each centre nav link
   below and wires its string. Registered client-side only, by the
   dynamic import in Header. */
declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      'plucked-underline': DetailedHTMLProps<HTMLAttributes<HTMLElement>, HTMLElement>
    }
  }
}

/* Site search (2026-12-04): a lazy chunk, the Liquid Glass engine
   and its Tailwind utilities load on the first summon, never with
   the page. Preloaded when the search button is hovered or focused,
   so the field still arrives instantly on click. */
const SiteSearch = lazy(() => import('./SiteSearch'))
const preloadSiteSearch = () => {
  void import('./SiteSearch')
}

const ICON_PROPS = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const

/* Small nav icons (same hand-drawn stroke style as the channel icons).
   Keyed by the page the link points to; the CTA keeps its button look.
   Restored 2026-12-04 on the owner's order: the vibe bar dropped
   them, she wants them back next to the centre titles. */
function NavIcon({ href }: { href: string }) {
  const key = href.includes('/services/')
    ? 'services'
    : href.includes('/articles/')
      ? 'articles'
    : href.includes('/process/')
      ? 'process'
      : href.includes('/work/')
        ? 'work'
        : href.includes('/about/')
          ? 'about'
          : href.includes('/faq/')
            ? 'faq'
            : 'contact'
  const paths: Record<string, ReactNode> = {
    services: (
      <>
        <rect x="4" y="4" width="7" height="7" rx="1.5" />
        <rect x="13" y="4" width="7" height="7" rx="1.5" />
        <rect x="4" y="13" width="7" height="7" rx="1.5" />
        <rect x="13" y="13" width="7" height="7" rx="1.5" />
      </>
    ),
    articles: (
      <>
        <path d="M6 3.5h8l4 4v13H6z" />
        <path d="M14 3.5v4h4M9 12h6M9 15.5h6" />
      </>
    ),
    process: (
      <>
        <path d="M8 6h13M8 12h13M8 18h13" />
        <path d="M3.5 6h.01M3.5 12h.01M3.5 18h.01" />
      </>
    ),
    work: (
      <>
        <rect x="3" y="5" width="18" height="14" rx="2" />
        <circle cx="9" cy="10" r="1.6" />
        <path d="m4.5 18 5-5 3 3 3.5-3.5 3.5 3.5" />
      </>
    ),
    about: (
      <>
        <circle cx="12" cy="12" r="8.5" />
        <path d="M12 11v5M12 7.5h.01" />
      </>
    ),
    faq: (
      <>
        <circle cx="12" cy="12" r="8.5" />
        <path d="M9.5 9.2a2.6 2.6 0 1 1 3.6 2.4c-.8.4-1.1 1-1.1 1.9M12 17h.01" />
      </>
    ),
    contact: (
      <>
        <rect x="3" y="5" width="18" height="14" rx="2" />
        <path d="m3.5 7 8.5 6 8.5-6" />
      </>
    ),
  }
  return (
    <span className={`nav-ico${key === 'process' ? ' nav-ico-process' : ''}`} aria-hidden="true">
      <svg {...ICON_PROPS}>{paths[key]}</svg>
    </span>
  )
}

/* The plucked string (microinteractions.dev, ported 2026-12-04): one
   quadratic path under each centre nav link's TEXT only, it lives
   inside the .nav-link-text span, so its box is exactly the text's
   width and it starts where the text starts, after the icon. The
   path's `d` never changes while it rings, the
   <plucked-underline> element (plucked-underline-element.ts) bends
   it once at the pluck point and the CSS in v5.css flattens it with
   scaleY on a damped-oscillation linear() easing whose duration is
   measured per link from that text width. */
function PluckString() {
  return (
    <svg className="pluck-string" viewBox="0 0 100 12" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0 6 Q50 13 100 6" />
    </svg>
  )
}

function MenuIcon({ open }: { open: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      {open ? (
        <>
          <path d="M5 5l14 14M19 5 5 19" />
        </>
      ) : (
        <>
          <path d="M4 7h16M4 12h16M4 17h16" />
        </>
      )}
    </svg>
  )
}

/* Channel purpose texts (v25/v27, owner order 2026-11-06): one caption
   per button, WITHOUT the channel name, the pill already names it.
   Shared by the home strip (Home.tsx) and the contact page (Blocks.tsx,
   vertical layout), so the wording stays identical in both places. */
export const CHANNEL_CAPTIONS: Record<Lang, { email: string; telegram: string; whatsapp: string; instagram: string }> = {
  fa: {
    email: 'برای Brief، فایل و هر چیزی که باید مکتوب بماند.',
    telegram: 'برای پرسش کوتاه.',
    whatsapp: 'برای پرسش کوتاه و هماهنگی زمان گفت وگو.',
    instagram: 'برای دیدن نمونه کارها و محتوای تازه.',
  },
  en: {
    email: 'For briefs, files and anything that should stay in writing.',
    telegram: 'For short questions.',
    whatsapp: 'For short questions and scheduling a conversation.',
    instagram: 'To see our work and fresh content.',
  },
}

/* Channel links with their designed icons, used in the footer, on the
   contact page and under the home contact strip (not footer-only).
   `captions` (home strip only, v25, owner order 2026-11-06): when given,
   each pill gets its purpose text directly underneath it, the channel
   name is NOT repeated in the caption, the pill already names it. The
   single caption line under the whole row (v24) was removed; the owner
   called it lifeless and wants one caption per button.
   `layout` (v27): 'horizontal' (default, footer, home strip) or
   'vertical' (contact page, Email, then Telegram, then WhatsApp, each
   with its caption underneath). */
export function ChannelLinks({
  captions,
  layout = 'horizontal',
  iconOnly = false,
}: {
  captions?: { email: string; telegram: string; whatsapp: string; instagram: string }
  layout?: 'horizontal' | 'vertical'
  iconOnly?: boolean
}) {
  const email = (
    <a className="channel-pill" href={`mailto:${CONTACT.email}`} aria-label={iconOnly ? (CONTACT.email) : undefined}>
      <EmailIcon />
      {!iconOnly && <span dir="ltr">{CONTACT.email}</span>}
    </a>
  )
  const telegram = (
    <a className="channel-pill" href={CONTACT.telegram} target="_blank" rel="noreferrer" aria-label={iconOnly ? (CONTACT.telegramHandle) : 'Telegram'}>
      <TelegramIcon />
      {!iconOnly && <span dir="ltr">Telegram {CONTACT.telegramHandle}</span>}
    </a>
  )
  const whatsapp = (
    <a className="channel-pill" href={CONTACT.whatsapp} target="_blank" rel="noreferrer" aria-label={iconOnly ? CONTACT.whatsappLabel : 'WhatsApp'}>
      <WhatsAppIcon />
      {/* dir="ltr": the phone number's digit groups are reordered by
          the bidi algorithm in an RTL page ("5200 186 910 98+");
          forcing LTR keeps "+98 910 186 5200" in order. Owner
          report 2026-11-06 01:10. */}
      {!iconOnly && <span dir="ltr">WhatsApp {CONTACT.whatsappLabel}</span>}
    </a>
  )
  const instagram = (
    <a className="channel-pill" href={CONTACT.instagram} target="_blank" rel="noreferrer noopener" aria-label={iconOnly ? CONTACT.instagramHandle : 'Instagram'}>
      <InstagramIcon />
      {!iconOnly && <span dir="ltr">Instagram {CONTACT.instagramHandle}</span>}
    </a>
  )
  const rowClass = layout === 'vertical' ? 'channel-row channel-column' : 'channel-row'
  if (!captions) {
    return (
      <div className={rowClass}>
        {email}
        {telegram}
        {whatsapp}
        {instagram}
      </div>
    )
  }
  return (
    <div className={rowClass}>
      <div className="channel-item">
        {email}
        <span className="channel-caption">{captions.email}</span>
      </div>
      <div className="channel-item">
        {telegram}
        <span className="channel-caption">{captions.telegram}</span>
      </div>
      <div className="channel-item">
        {whatsapp}
        <span className="channel-caption">{captions.whatsapp}</span>
      </div>
      <div className="channel-item">
        {instagram}
        <span className="channel-caption">{captions.instagram}</span>
      </div>
    </div>
  )
}

/* The contact page's channel index (redesign 2026-12-04, owner order:
   the page read as AI-generated with the pill row). The three direct
   channels are presented as an editorial index instead of pills: one
   large tappable row per channel with a hairline rule, the designed
   icon bare (no circle, no chip), the channel name set large, its
   purpose caption from CHANNEL_CAPTIONS, the address/handle in mono,
   and a forward arrow at the far end. Used ONLY on the contact page
   (Blocks.tsx, the contact-side group); the footer and the home strip
   keep ChannelLinks. */
export function ChannelIndex({
  captions,
  lang,
}: {
  captions: { email: string; telegram: string; whatsapp: string; instagram: string }
  lang: Lang
}) {
  const names =
    lang === 'fa'
      ? { email: 'ایمیل', telegram: 'تلگرام', whatsapp: 'واتس اپ', instagram: 'اینستاگرام' }
      : { email: 'Email', telegram: 'Telegram', whatsapp: 'WhatsApp', instagram: 'Instagram' }
  const arrow = lang === 'fa' ? '←' : '→'
  const rows = [
    {
      key: 'email',
      name: names.email,
      value: CONTACT.email,
      caption: captions.email,
      href: `mailto:${CONTACT.email}`,
      external: false,
      icon: <EmailIcon />,
    },
    {
      key: 'telegram',
      name: names.telegram,
      value: CONTACT.telegramHandle,
      caption: captions.telegram,
      href: CONTACT.telegram,
      external: true,
      icon: <TelegramIcon />,
    },
    {
      key: 'whatsapp',
      name: names.whatsapp,
      value: CONTACT.whatsappLabel,
      caption: captions.whatsapp,
      href: CONTACT.whatsapp,
      external: true,
      icon: <WhatsAppIcon />,
    },
    {
      key: 'instagram',
      name: names.instagram,
      value: CONTACT.instagramHandle,
      caption: captions.instagram,
      href: CONTACT.instagram,
      external: true,
      icon: <InstagramIcon />,
    },
  ]
  return (
    <div className="channel-index">
      {rows.map((r) => (
        <a
          key={r.key}
          className="channel-index-row"
          href={r.href}
          {...(r.external ? { target: '_blank', rel: 'noreferrer noopener' } : {})}
        >
          <span className="channel-index-icon">{r.icon}</span>
          <span className="channel-index-main">
            <span className="channel-index-name">{r.name}</span>
            <span className="channel-index-caption">{r.caption}</span>
          </span>
          <span className="channel-index-value" dir="ltr">
            {r.value}
          </span>
          <span className="channel-index-arrow" aria-hidden="true">
            {arrow}
          </span>
        </a>
      ))}
    </div>
  )
}

/* Designed channel icons (hand-drawn for dadmor, inline SVG, no emoji,
   no stock-icon-library look). v5 §5.9. */
export function TelegramIcon() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 3.5 10.2 14.3" />
      <path d="M21 3.5 14.8 21l-4.6-6.7L21 3.5z" />
      <path d="M21 3.5 3.5 10.2l6.7 4.1L21 3.5z" />
    </svg>
  )
}

export function WhatsAppIcon() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3.5a8.5 8.5 0 0 0-7.3 12.8L3.5 20.5l4.3-1.1A8.5 8.5 0 1 0 12 3.5z" />
      <path d="M9 9.2c.5 2.4 2.4 4.3 4.8 4.8l.9-1.2 1.8.9c-.3 1.1-1.4 1.6-2.5 1.2-2.9-.9-5.2-3.2-6.1-6.1-.4-1.1.1-2.2 1.2-2.5l.9 1.8-1 1.1z" />
    </svg>
  )
}

export function InstagramIcon() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <path d="M17.2 6.8h.01" />
    </svg>
  )
}

export function EmailIcon() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="m3.5 7 8.5 6 8.5-6" />
    </svg>
  )
}

function MoonIcon() {
  return (
    <svg className="icon-moon" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
      <path d="M20.4 14.2A8.3 8.3 0 0 1 9.8 3.6a8.3 8.3 0 1 0 10.6 10.6z" />
    </svg>
  )
}

function SunIcon() {
  return (
    <svg className="icon-sun" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </svg>
  )
}

function SearchIcon() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
      <circle cx="11" cy="11" r="7" />
      <path d="m20.5 20.5-4.6-4.6" />
    </svg>
  )
}

function ChevronIcon() {
  return (
    <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m6 9 6 6 6-6" />
    </svg>
  )
}

export function Header({ lang, theme, onToggleTheme }: { lang: Lang; theme: 'dark' | 'light'; onToggleTheme: () => void }) {
  /* Plucked underline (2026-12-04): the <plucked-underline> element
     exists only in the browser, so it registers after mount; until
     then its wrapper is display:contents and the links are plain. */
  useEffect(() => {
    void import('./plucked-underline-element')
  }, [])
  const [menuOpen, setMenuOpen] = useState(false)
  /* Services MEGA panel (owner order 2026-12-04): three open sources,
     click/keyboard (subOpen), desktop hover (hoverOpen) and the
     post-Escape suppression of that hover (hoverOff), so Escape can
     close a hover-opened panel while the pointer is still over the
     item; the suppression lifts when the pointer leaves the item. */
  const [subOpen, setSubOpen] = useState(false)
  const [hoverOpen, setHoverOpen] = useState(false)
  const [hoverOff, setHoverOff] = useState(false)
  const panelOpen = subOpen || (hoverOpen && !hoverOff)
  const subRef = useRef<HTMLLIElement>(null)
  const subToggleRef = useRef<HTMLButtonElement>(null)
  /* Hover close delay (vibe navbar test, 2026-12-04): leaving the
     services item does not close the panel at once, a 240ms timer
     does, and re-entering the item (or its panel, a DOM child of the
     item) cancels it, so crossing the gap between the bar and the
     wide panel never flickers it shut. */
  const panelCloseTimer = useRef<number | null>(null)
  const cancelPanelClose = () => {
    if (panelCloseTimer.current !== null) {
      window.clearTimeout(panelCloseTimer.current)
      panelCloseTimer.current = null
    }
  }
  const schedulePanelClose = () => {
    cancelPanelClose()
    panelCloseTimer.current = window.setTimeout(() => {
      panelCloseTimer.current = null
      setHoverOpen(false)
      setHoverOff(false)
    }, 240)
  }
  const loc = useLocation()
  const closePanel = () => {
    cancelPanelClose()
    setSubOpen(false)
    setHoverOpen(false)
    setHoverOff(false)
  }
  // Route change closes the services panel (link clicks also close
  // the mobile menu below).
  useEffect(() => {
    cancelPanelClose()
    setSubOpen(false)
    setHoverOpen(false)
    setHoverOff(false)
  }, [loc.pathname])
  // A click anywhere outside the services item closes the panel, and
  // Escape closes it from anywhere (returning focus to the toggle
  // when focus was inside the panel).
  useEffect(() => {
    if (!panelOpen) return
    const onDown = (e: PointerEvent) => {
      if (subRef.current && !subRef.current.contains(e.target as Node)) {
        setSubOpen(false)
        setHoverOff(true)
      }
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        const inside = subRef.current?.contains(document.activeElement)
        setSubOpen(false)
        setHoverOff(true)
        if (inside) subToggleRef.current?.focus()
      }
    }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [panelOpen])
  const menuBtnRef = useRef<HTMLButtonElement>(null)
  const [searchOpen, setSearchOpen] = useState(false)
  const searchBtnRef = useRef<HTMLButtonElement>(null)
  // Ctrl+K (or Cmd+K) summons the site search from anywhere.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setSearchOpen(true)
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])
  const closeSearch = () => {
    setSearchOpen(false)
    // Focus returns to the button that summoned the search.
    window.setTimeout(() => searchBtnRef.current?.focus(), 0)
  }
  // v33: Escape closes the mobile menu and returns focus to the menu
  // button (R-39, the menu already closed on link click and carried
  // correct aria-expanded/aria-controls, but had no keyboard close).
  useEffect(() => {
    if (!menuOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false)
        menuBtnRef.current?.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [menuOpen])
  const labels = THEME_LABELS[lang]
  const homeHref = lang === 'fa' ? '/' : '/en/'
  // The language switch must keep the query string (e.g. ?service= on the
  // estimator), the v5 QA caught it being dropped.
  const otherHref = otherLangPath(loc.pathname === '' ? '/' : loc.pathname, lang) + loc.search
  const cta = CTA_ESTIMATOR[lang]
  const mega = SERVICES_MEGA[lang]
  /* Nav order (owner's written report, 2026-12-04): «تماس» sits IN
     the centre links row, directly after «پرسش ها», NAV already
     orders it last, with its envelope NavIcon like every other
     centre link. The actions group carries only the estimator CTA,
     the search button, the FA | EN switch and the theme toggle, in
     that order from the links toward the edge. */
  const centreLinks = NAV[lang]
  const closeAll = () => {
    setMenuOpen(false)
    closePanel()
  }
  /* Theme flip (2026-12-09): App dispatches 'dadmor:close-transient-ui'
     before the ink spread starts, so an open menu / mega panel /
     search overlay can never sit on top of the transition. The ref
     always holds the latest closers, so the listener subscribes once. */
  const closeTransientRef = useRef(() => {})
  useEffect(() => {
    closeTransientRef.current = () => {
      setMenuOpen(false)
      closePanel()
      setSearchOpen(false)
    }
  })
  useEffect(() => {
    const onCloseTransient = () => closeTransientRef.current()
    window.addEventListener('dadmor:close-transient-ui', onCloseTransient)
    return () => window.removeEventListener('dadmor:close-transient-ui', onCloseTransient)
  }, [])
  return (
    <>
    <header className="site-header">
      <nav className="nav container" aria-label={lang === 'fa' ? 'منوی اصلی' : 'Main menu'}>
        <Link className="brand" to={homeHref} aria-label={lang === 'fa' ? 'dadmor، صفحه اصلی' : 'dadmor, home'}>
          <LionIcon breathing={false} />
          <LionWordmark />
        </Link>
        <ul className={`nav-links${menuOpen ? ' open' : ''}`} id="nav-links">
          {centreLinks.map((l) => {
            const isServices = l.href.endsWith('/services/')
            if (!isServices) {
              return (
                <li key={l.href}>
                  <plucked-underline>
                    <Link to={l.href} data-pluck="" onClick={() => setMenuOpen(false)}>
                      <NavIcon href={l.href} />
                      <span className="nav-link-text">
                        {l.text}
                        <PluckString />
                      </span>
                    </Link>
                  </plucked-underline>
                </li>
              )
            }
            /* Services panel (vibe navbar test, 2026-12-04): the
               wide HORIZONTAL mega panel is back, the six services
               in columns across a full-width panel under the bar,
               the two free tools as slim rows along its bottom edge.
               Desktop opens it on HOVER (mouseover in, mouseleave
               out, with the 240ms close delay above); click and
               keyboard focus still toggle it and Escape closes it.
               In the mobile menu the same rows fold in as a list. */
            return (
              <li
                key={l.href}
                ref={subRef}
                className={`nav-item-sub${panelOpen ? ' open' : ''}`}
                onMouseEnter={() => {
                  if (window.matchMedia('(min-width: 1024px)').matches) {
                    cancelPanelClose()
                    setHoverOpen(true)
                    setHoverOff(false)
                  }
                }}
                onMouseLeave={schedulePanelClose}
                onFocus={(e) => {
                  // Keyboard entry only: a mouse click focuses too,
                  // and the click handlers below own that toggle.
                  if ((e.target as HTMLElement).matches(':focus-visible')) setSubOpen(true)
                }}
                onBlur={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node)) setSubOpen(false)
                }}
              >
                <span className="nav-sub-wrap">
                  <plucked-underline>
                    <Link
                      to={l.href}
                      data-pluck=""
                      onClick={(e) => {
                        e.preventDefault()
                        setSubOpen((v) => !v)
                      }}
                    >
                      <NavIcon href={l.href} />
                      <span className="nav-link-text">
                        {l.text}
                        <PluckString />
                      </span>
                    </Link>
                  </plucked-underline>
                  <button
                    type="button"
                    ref={subToggleRef}
                    className="nav-sub-toggle"
                    aria-expanded={panelOpen}
                    aria-haspopup="true"
                    aria-controls="services-mega-panel"
                    aria-label={lang === 'fa' ? 'زیرمنوی خدمت ها' : 'Services submenu'}
                    onClick={() => setSubOpen((v) => !v)}
                  >
                    <ChevronIcon />
                  </button>
                </span>
                <div className="nav-mega" id="services-mega-panel">
                  <ul className="mega-list">
                    {mega.items.map((s) => (
                      <li key={s.href}>
                        <Link className="mega-row" to={s.href} onClick={closeAll}>
                          <span className="row-icon" aria-hidden="true" dangerouslySetInnerHTML={{ __html: s.icon }} />
                          <span className="mega-row-main">
                            <span className="mega-row-title">{s.text}</span>
                            <span className="mega-row-desc">{s.desc}</span>
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                  <div className="mega-foot">
                    {mega.tools.map((t) => (
                      <Link className="mega-tool" key={t.href} to={t.href} onClick={closeAll}>
                        <span className="row-icon" aria-hidden="true" dangerouslySetInnerHTML={{ __html: t.icon }} />
                        <span className="mega-row-main">
                          <span className="mega-row-title">{t.text}</span>
                          <span className="mega-row-desc">{t.desc}</span>
                        </span>
                      </Link>
                    ))}
                  </div>
                </div>
              </li>
            )
          })}
          <li className="nav-cta-item">
            <Link className="btn btn-primary btn-small" to={cta.href} onClick={() => setMenuOpen(false)}>
              {cta.text}
            </Link>
          </li>
        </ul>
        <div className="nav-actions">
          <Link className="btn btn-primary btn-small nav-cta-desktop" to={cta.href}>
            {cta.text}
          </Link>
          <button
            type="button"
            className="search-toggle"
            ref={searchBtnRef}
            aria-label={lang === 'fa' ? 'جستجو در سایت' : 'Search the site'}
            onClick={() => setSearchOpen(true)}
            onPointerEnter={preloadSiteSearch}
            onFocus={preloadSiteSearch}
          >
            <SearchIcon />
          </button>
          {/* Language switch (owner order 2026-12-04): the plain
              FA | EN text switch of the pre-vibe bar, restored in
              place of the vibe pill + panel. Its styles never left
              legacy.css (.lang-switch / .lang-sep). */}
          <nav className="lang-switch" aria-label={lang === 'fa' ? 'زبان' : 'Language'}>
            <Link to={lang === 'fa' ? loc.pathname + loc.search : otherHref} hrefLang="fa" lang="fa" aria-current={lang === 'fa' ? 'true' : undefined}>
              FA
            </Link>
            <span className="lang-sep" aria-hidden="true" />
            <Link to={lang === 'en' ? loc.pathname + loc.search : otherHref} hrefLang="en" lang="en" aria-current={lang === 'en' ? 'true' : undefined}>
              EN
            </Link>
          </nav>
          <button
            type="button"
            className="theme-toggle"
            data-state={theme}
            data-ink-live
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? labels.toLight : labels.toDark}
          >
            {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
          </button>
          <button
            type="button"
            className="menu-btn"
            ref={menuBtnRef}
            aria-expanded={menuOpen}
            aria-controls="nav-links"
            aria-label={menuOpen ? labels.closeMenu : labels.openMenu}
            onClick={() => setMenuOpen((v) => !v)}
          >
            <MenuIcon open={menuOpen} />
            <span className="visually-hidden">{menuOpen ? labels.closeMenu : labels.openMenu}</span>
          </button>
        </div>
      </nav>
    </header>
    {searchOpen && (
      <Suspense fallback={null}>
        <SiteSearch lang={lang} onClose={closeSearch} />
      </Suspense>
    )}
    </>
  )
}

export function Footer({ lang }: { lang: Lang }) {
  const chrome = CHROME[lang]
  const privacyHref = lang === 'fa' ? '/privacy/' : '/en/privacy/'
  const hasPrivacy = Boolean(metaForRoute(privacyHref))
  const [servicesColumn, companyColumn, toolsColumn] = chrome.columns
  const companyLinks = companyColumn?.links ?? []
  const companyLink = (suffix: string) => companyLinks.find((link) => link.href.endsWith(suffix))!
  const processLink = NAV[lang].find((link) => link.href.endsWith('/process/'))!
  const servicesHref = lang === 'fa' ? '/services/' : '/en/services/'
  const footerColumns = [
    {
      heading: lang === 'fa' ? 'دادمور' : 'dadmor',
      links: [companyLink('/about/'), companyLink('/work/'), companyLink('/articles/')],
    },
    {
      heading: servicesColumn?.heading ?? (lang === 'fa' ? 'خدمت ها' : 'Services'),
      links: [
        { text: lang === 'fa' ? 'همه خدمت ها' : 'All services', href: servicesHref },
        ...(toolsColumn?.links ?? []),
      ],
    },
    {
      heading: lang === 'fa' ? 'راهنما' : 'Help',
      links: [processLink, companyLink('/faq/'), companyLink('/contact/')],
    },
  ]
  const links = [
    {
      key: 'instagram',
      label: lang === 'fa' ? 'اینستاگرام' : 'Instagram',
      href: CONTACT.instagram,
      icon: <InstagramIcon />,
    },
    {
      key: 'telegram',
      label: lang === 'fa' ? 'تلگرام' : 'Telegram',
      href: CONTACT.telegram,
      icon: <TelegramIcon />,
    },
    {
      key: 'whatsapp',
      label: lang === 'fa' ? 'واتس اپ' : 'WhatsApp',
      href: CONTACT.whatsapp,
      icon: <WhatsAppIcon />,
    },
    {
      key: 'email',
      label: lang === 'fa' ? 'ایمیل' : 'Email',
      href: `mailto:${CONTACT.email}`,
      icon: <EmailIcon />,
    },
  ]
  return (
    <footer className="site-footer">
      <div className="footer-shell" lang={lang} dir={lang === 'fa' ? 'rtl' : 'ltr'}>
        <div className="footer-top">
          <nav className="footer-link-columns" aria-label={lang === 'fa' ? 'پیوندهای سایت' : 'Site links'}>
            {footerColumns.map((col, index) => (
              <section className={`footer-link-group footer-link-group-${index + 1}`} key={col.heading}>
                <h2 className="footer-group-title">{col.heading}</h2>
                <ul>
                  {col.links.map((link) => (
                    <li key={link.href}>
                      <plucked-underline>
                        <Link to={link.href} data-pluck="">
                          <span className="nav-link-text">
                            {link.text}
                            <PluckString />
                          </span>
                        </Link>
                      </plucked-underline>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </nav>
          <div className="footer-brand">
            <Link
              className="footer-brand-mark"
              to={lang === 'fa' ? '/' : '/en/'}
              aria-label={lang === 'fa' ? 'dadmor، صفحه اصلی' : 'dadmor, home'}
            >
              <LionIcon breathing={false} />
              <LionWordmark />
            </Link>
            <p className="footer-brand-line">
              {lang === 'fa'
                ? 'وب‌سایت، محصول و امنیت. اول Scope را روشن می‌کنیم.'
                : 'Websites, products and security. Scope first, always.'}
            </p>
          </div>
        </div>

        <div className="footer-divider" aria-hidden="true" />

        <div className="footer-bottom">
          <div className="footer-legal">
            <span className="footer-copyright" dir="ltr">
              © dadmor {COPYRIGHT_YEAR}
            </span>
            {hasPrivacy && (
              <plucked-underline>
                <Link to={privacyHref} data-pluck="">
                  <span className="nav-link-text">
                    {lang === 'fa' ? 'حریم خصوصی' : 'Privacy Policy'}
                    <PluckString />
                  </span>
                </Link>
              </plucked-underline>
            )}
          </div>
          <nav className="footer-socials" aria-label={lang === 'fa' ? 'راه های ارتباطی' : 'Social channels'}>
            {links.map((link) => (
              <a
                className="footer-social-link"
                key={link.key}
                href={link.href}
                aria-label={link.label}
                {...(link.key === 'email' ? {} : { target: '_blank', rel: 'noreferrer noopener' })}
              >
                <span className="footer-social-icon">{link.icon}</span>
              </a>
            ))}
          </nav>
        </div>
      </div>
    </footer>
  )
}
