/* Custom desktop cursor (owner order, 2026-11-17): a small green dot,
   the lion's eye colour, with a violet ring that trails it. The ring
   grows over interactive elements and turns into a slim bar over text
   fields. Only activates on fine pointers (mouse/trackpad) and never
   under prefers-reduced-motion; touch devices and no-JS keep the native
   cursor. The native cursor is hidden only while this component is
   active (html.has-custom-cursor), and the elements stay invisible
   until the first mouse move, so prerendered HTML shows nothing. */
import { useEffect, useRef } from 'react'

export default function Cursor() {
  const dotRef = useRef<HTMLDivElement>(null)
  const ringRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!window.matchMedia('(pointer: fine)').matches) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const dot = dotRef.current
    const ring = ringRef.current
    if (!dot || !ring) return

    const root = document.documentElement
    root.classList.add('has-custom-cursor')

    /* One rAF loop serves both parts (2026-12-09 hero perf fix):
       the dot is glued to the pointer, the ring lerps toward it.
       Pointer events only record the latest position; every DOM write
       (transforms, closest() walks, class toggles) happens at most
       once per frame, so a blocked main thread can never queue dozens
       of stale writes behind a capture. The loop starts on the first
       move and stops itself once the ring has settled and no new event
       arrived, so it costs nothing while the pointer is still.
       (The first version lerped the ring in rAF and felt severely
       laggy, owner report 2026-11-17 - that version lerped the DOT
       too; here the dot stays glued per frame and only the ring
       trails, which is what the old CSS transition did, without the
       per-event transition restarts that froze it.) */
    const TEXT_SEL =
      'input[type="text"], input[type="email"], input[type="search"], input[type="url"], input[type="tel"], input[type="number"], input[type="password"], input:not([type]), textarea, [contenteditable="true"]'
    const HOT_SEL = 'a, button, select, label, [role="button"], summary, .work-item'
    let latestX = 0
    let latestY = 0
    let latestTarget: EventTarget | null = null
    let hasLatest = false
    let ringX = 0
    let ringY = 0
    let shown = false
    let raf = 0
    let loopRunning = false

    const step = () => {
      raf = 0
      /* Consume the pending event (a new one arriving mid-frame sets
         hasLatest again and keeps the loop alive below). */
      hasLatest = false
      const x = latestX
      const y = latestY
      dot.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%)`
      if (!shown) {
        shown = true
        /* Snap the ring to the pointer on first show, no glide in
           from the top-left corner. */
        ringX = x
        ringY = y
        dot.style.opacity = '1'
        ring.style.opacity = '1'
      } else {
        ringX += (x - ringX) * 0.22
        ringY += (y - ringY) * 0.22
        if (Math.abs(x - ringX) < 0.5 && Math.abs(y - ringY) < 0.5) {
          ringX = x
          ringY = y
        }
      }
      ring.style.transform = `translate3d(${ringX}px, ${ringY}px, 0) translate(-50%, -50%)`
      const t = latestTarget as HTMLElement | null
      /* Only text-like inputs get the caret bar. A bare `input` selector
         also matched radios and checkboxes, painting the violet text
         bar over the native radio disc in the tools (owner report with
         screenshot, 2026-12-04); those sit inside <label>, which the
         hot selector below already covers. */
      const text = t?.closest(TEXT_SEL)
      const hot = t?.closest(HOT_SEL)
      ring.classList.toggle('cursor-ring-text', !!text)
      ring.classList.toggle('cursor-ring-hot', !text && !!hot)
      dot.classList.toggle('cursor-dot-hot', !text && !!hot)
      if (hasLatest || Math.abs(x - ringX) > 0.5 || Math.abs(y - ringY) > 0.5) {
        raf = requestAnimationFrame(step)
      } else {
        loopRunning = false
      }
    }
    const onMove = (e: MouseEvent) => {
      latestX = e.clientX
      latestY = e.clientY
      latestTarget = e.target
      hasLatest = true
      if (!loopRunning) {
        loopRunning = true
        raf = requestAnimationFrame(step)
      }
    }
    const onLeave = () => {
      if (raf) {
        cancelAnimationFrame(raf)
        raf = 0
      }
      loopRunning = false
      hasLatest = false
      dot.style.opacity = '0'
      ring.style.opacity = '0'
      shown = false
    }
    window.addEventListener('mousemove', onMove, { passive: true })
    document.documentElement.addEventListener('mouseleave', onLeave)
    return () => {
      if (raf) cancelAnimationFrame(raf)
      window.removeEventListener('mousemove', onMove)
      document.documentElement.removeEventListener('mouseleave', onLeave)
      root.classList.remove('has-custom-cursor')
    }
  }, [])

  return (
    <>
      <div ref={ringRef} className="cursor-ring" aria-hidden="true" />
      <div ref={dotRef} className="cursor-dot" aria-hidden="true" />
    </>
  )
}
