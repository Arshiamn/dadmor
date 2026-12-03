/* Work galleries (owner order 2026-11-30): each portfolio sample's
   screenshots become ONE flip-through gallery in a fixed desktop-ratio
   frame, instead of a long vertical stack of full-length shots. The
   work entries are raw HTML (Blocks.tsx), so — like the tilt and the
   reveal in scroll-story.ts — this is a client-side enhancer over the
   shared article/figure markup: every .work-item outside the homepage
   work section gets the same treatment, Ghazal included. Without JS
   the shots simply stack with air between them (v5.css), so nothing
   depends on this running.
   Controls: prev/next glass arrows over the frame, a dot row and a
   counter (۱/۴ on FA, 1 / 4 on EN) under it, touch swipe, and arrow
   keys while the gallery has focus. No autoplay, no libraries; the
   only animation is an opacity crossfade, off under reduced motion
   (v5.css). Portrait shots (a mobile frame) are contained, not
   stretched. */
import { useEffect } from 'react'

const LABELS = {
  fa: { gallery: 'گالری عکس‌های نمونه کار', prev: 'عکس قبلی', next: 'عکس بعدی', slide: 'عکس' },
  en: { gallery: "Work sample photo gallery", prev: 'Previous photo', next: 'Next photo', slide: 'Photo' },
} as const

const CHEVRON =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>'

function toFaDigits(n: number): string {
  return String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)])
}

function enhance(article: HTMLElement, lang: 'fa' | 'en', rtl: boolean): void {
  const figures = Array.from(article.querySelectorAll<HTMLElement>('figure.work-item-shot'))
  if (figures.length === 0) return
  const t = LABELS[lang]

  const gallery = document.createElement('div')
  gallery.className = 'work-gallery'
  gallery.setAttribute('role', 'group')
  gallery.setAttribute('aria-roledescription', 'carousel')
  gallery.setAttribute('aria-label', t.gallery)
  gallery.tabIndex = 0

  const frame = document.createElement('div')
  frame.className = 'wg-frame'
  gallery.appendChild(frame)

  // The gallery takes the exact place of the first shot; the shots
  // then move into its frame as slides.
  figures[0].replaceWith(gallery)

  // Move the shots into the frame as slides.
  figures.forEach((fig, i) => {
    fig.classList.add('wg-slide')
    if (i === 0) fig.classList.add('active')
    else fig.setAttribute('aria-hidden', 'true')
    const img = fig.querySelector('img')
    if (img) {
      // A press-and-drag on an <img> starts a native HTML5 drag and
      // swallows the pointerup the swipe handler waits for.
      img.draggable = false
      const w = Number(img.getAttribute('width')) || img.naturalWidth
      const h = Number(img.getAttribute('height')) || img.naturalHeight
      if (w > 0 && h > w) fig.classList.add('wg-contain')
    }
    frame.appendChild(fig)
  })

  let bar: HTMLElement | null = null
  let counter: HTMLElement | null = null
  let dots: HTMLButtonElement[] = []
  let prevBtn: HTMLButtonElement | null = null
  let nextBtn: HTMLButtonElement | null = null
  const multi = figures.length > 1
  if (multi) {
    prevBtn = document.createElement('button')
    prevBtn.type = 'button'
    prevBtn.className = 'wg-btn wg-prev'
    prevBtn.setAttribute('aria-label', t.prev)
    prevBtn.innerHTML = CHEVRON
    nextBtn = document.createElement('button')
    nextBtn.type = 'button'
    nextBtn.className = 'wg-btn wg-next'
    nextBtn.setAttribute('aria-label', t.next)
    nextBtn.innerHTML = CHEVRON
    frame.appendChild(prevBtn)
    frame.appendChild(nextBtn)

    bar = document.createElement('div')
    bar.className = 'wg-bar'
    const dotWrap = document.createElement('div')
    dotWrap.className = 'wg-dots'
    dots = figures.map((_, i) => {
      const d = document.createElement('button')
      d.type = 'button'
      d.className = 'wg-dot' + (i === 0 ? ' active' : '')
      d.setAttribute('aria-label', `${t.slide} ${lang === 'fa' ? toFaDigits(i + 1) : i + 1}`)
      dotWrap.appendChild(d)
      return d
    })
    counter = document.createElement('span')
    counter.className = 'wg-counter'
    bar.appendChild(dotWrap)
    bar.appendChild(counter)
    gallery.appendChild(bar)
  }

  /* Flipping must not wake the card's own effects (owner report
     2026-12-03): a tap on the arrows lands :hover on the whole
     .work-item, so its rainbow foil and sweep fall over the photos and,
     on touch, stick there. While a gallery interaction is in flight the
     article carries .wg-interacting, and v5.css silences the foil, the
     sweep and the tilt for exactly that window. */
  let interactTimer: ReturnType<typeof setTimeout> | null = null
  const markInteracting = () => {
    article.classList.add('wg-interacting')
    if (interactTimer) clearTimeout(interactTimer)
    interactTimer = setTimeout(() => article.classList.remove('wg-interacting'), 450)
  }
  gallery.addEventListener('pointerdown', markInteracting)
  gallery.addEventListener('keydown', markInteracting)

  let idx = 0
  // Listeners live on the gallery's own elements and die with them on
  // route change, so there is deliberately no teardown: StrictMode's
  // dev double-effect (setup, cleanup, setup) would strip them and the
  // data-wg guard below would then skip re-wiring, leaving dead arrows.
  const on = (el: HTMLElement, type: string, fn: (e: Event) => void) => {
    el.addEventListener(type, fn)
  }

  const render = () => {
    figures.forEach((fig, i) => {
      fig.classList.toggle('active', i === idx)
      if (i === idx) fig.removeAttribute('aria-hidden')
      else fig.setAttribute('aria-hidden', 'true')
    })
    dots.forEach((d, i) => d.classList.toggle('active', i === idx))
    if (counter) {
      counter.textContent =
        lang === 'fa'
          ? `${toFaDigits(idx + 1)}/${toFaDigits(figures.length)}`
          : `${idx + 1} / ${figures.length}`
    }
  }
  const go = (i: number) => {
    idx = (i + figures.length) % figures.length
    render()
  }
  render()

  if (multi) {
    // "Forward" follows the reading direction: in RTL the next arrow
    // sits at inline-end (the left) and points left.
    const forward = rtl ? -1 : 1
    on(prevBtn!, 'click', () => go(idx - 1))
    on(nextBtn!, 'click', () => go(idx + 1))
    dots.forEach((d, i) => on(d, 'click', () => go(i)))
    on(gallery, 'keydown', (e) => {
      const ke = e as KeyboardEvent
      if (ke.key !== 'ArrowLeft' && ke.key !== 'ArrowRight') return
      const dir = ke.key === 'ArrowRight' ? 1 : -1
      ke.preventDefault()
      go(idx + dir * forward)
    })
    // Swipe: a horizontal drag past the threshold pages the gallery;
    // the sign mirrors the arrows, so the gesture feels the same in
    // both writing directions.
    let startX: number | null = null
    on(frame, 'pointerdown', (e) => {
      if ((e.target as HTMLElement).closest('.wg-btn')) return
      startX = (e as PointerEvent).clientX
    })
    on(frame, 'pointerup', (e) => {
      if (startX === null) return
      const dx = (e as PointerEvent).clientX - startX
      startX = null
      if (Math.abs(dx) < 44) return
      go(idx + (dx < 0 ? 1 : -1) * forward)
    })
    on(frame, 'pointercancel', () => {
      startX = null
    })
  }
}

export function useWorkGalleries(dep: string, lang: 'fa' | 'en') {
  useEffect(() => {
    if (typeof window === 'undefined') return
    // lang comes from React, not document.documentElement: this effect
    // runs before the shell's own effect copies lang/dir onto <html>.
    const rtl = lang === 'fa'
    document
      .querySelectorAll<HTMLElement>('article.work-item')
      .forEach((article) => {
        if (article.closest('.home-work')) return
        if (article.dataset.wg) return
        article.dataset.wg = '1'
        enhance(article, lang, rtl)
      })
    // No cleanup: see the note in enhance(). Re-run per page, like
    // useScrollStory.
  }, [dep, lang])
}
