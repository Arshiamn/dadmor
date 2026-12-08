/* HeroDotField — concept 01's ambient dot cloud as a light 2D canvas.
   (dadmor hero 01 + 03 + 07, 2026-12-08.) This REPLACES the three.js
   HeroCanvas (~925 KB chunk, terrain + rain + aurora in WebGL): a few
   hundred drifting halftone dots on a plain 2D canvas, ~2 KB of code,
   no dependency, and it runs on EVERY device — including the phones
   the old canvas was gated off (below 768px they only ever saw the
   static CSS dot tile). The lion's own assemble entrance lives in
   Hero.tsx (per-circle CSS), not here; this canvas is the field the
   lion assembles out of.

   Theme: colours are read live from the CSS variables (--color-dot,
   --color-live) with getComputedStyle, and re-read whenever
   data-theme changes (MutationObserver) AND whenever the `dark` prop
   changes, so the field follows the theme toggle — including the
   ink-bleed View Transition — with no snapshot/freeze problem: a 2D
   canvas paints its current bitmap into the transition snapshot like
   any other element. No `view-transition-name` anywhere in the hero.

   Gates: reduced-motion renders nothing at all; the loop pauses when
   the hero scrolls off-screen (IntersectionObserver) or the tab hides,
   and the canvas fades in only after its first real frame (.is-ready),
   mirroring the old canvas behaviour so there is no pop. DPR capped
   at 1.25, same as the old canvas. */
import { useEffect, useRef, useState } from 'react'

type Dot = {
  x: number
  y: number
  r: number
  vx: number
  vy: number
  phase: number
  speed: number
  green: boolean
}

function readThemeColors(): { violet: string; green: string } {
  const cs = getComputedStyle(document.documentElement)
  const violet = cs.getPropertyValue('--color-dot').trim() || '#8c80ff'
  const green = cs.getPropertyValue('--color-live').trim() || '#00e676'
  return { violet, green }
}

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '')
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h
  const n = parseInt(full.slice(0, 6), 16)
  if (Number.isNaN(n)) return [140, 128, 255]
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

/* Deterministic PRNG (mulberry32) so the field is stable across
   re-mounts instead of reshuffling on every theme toggle. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export default function HeroDotField({ dark }: { dark: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const darkRef = useRef(dark)
  /* Loop state lives in a ref object, mutated only inside the effect
     and its callbacks — never a reassigned `let` (React Compiler
     lint stays quiet, same shape as the rest of the codebase). */
  const loopRef = useRef({ raf: 0, running: false, visible: true, ready: false, w: 0, h: 0, dots: [] as Dot[] })
  /* Client-only mount: the prerendered HTML carries no canvas (the
     server has no viewport to size it for), so the first client render
     matches the SSR output exactly and the canvas mounts in an effect
     — the same no-hydration-mismatch shape the old lazy HeroCanvas had. */
  const [mounted, setMounted] = useState(false)

  /* Keep the ref in step with the prop (assigned in an effect, never
     during render). The canvas effect reads it for its colours. */
  useEffect(() => {
    darkRef.current = dark
  }, [dark])

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    setMounted(true)
  }, [])

  useEffect(() => {
    if (!mounted) return
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const hero = canvas.parentElement
    if (!hero) return

    const dpr = Math.min(1.25, window.devicePixelRatio || 1)
    const loop = loopRef.current
    /* Palette as one mutable object (property writes only) so the
       React Compiler lint stays quiet. */
    const palette = {
      violet: hexToRgb(readThemeColors().violet),
      green: hexToRgb(readThemeColors().green),
    }
    const pointer = { x: -9999, y: -9999, active: false }

    const seedDots = () => {
      const rand = mulberry32(20261208)
      const count = Math.max(90, Math.min(240, Math.round((loop.w * loop.h) / 9000)))
      const darkMode = darkRef.current
      loop.dots = Array.from({ length: count }, () => {
        const green = darkMode ? rand() < 0.06 : rand() < 0.05
        return {
          x: rand() * loop.w,
          y: rand() * loop.h,
          r: 0.8 + rand() * 1.8,
          vx: (rand() - 0.5) * 0.12,
          vy: (rand() - 0.5) * 0.09,
          phase: rand() * Math.PI * 2,
          speed: 0.4 + rand() * 0.8,
          green,
        }
      })
    }

    const resize = () => {
      const rect = hero.getBoundingClientRect()
      loop.w = Math.max(1, Math.round(rect.width))
      loop.h = Math.max(1, Math.round(rect.height))
      canvas.width = Math.round(loop.w * dpr)
      canvas.height = Math.round(loop.h * dpr)
      canvas.style.width = `${loop.w}px`
      canvas.style.height = `${loop.h}px`
      seedDots()
    }

    const recolor = () => {
      const colors = readThemeColors()
      palette.violet = hexToRgb(colors.violet)
      palette.green = hexToRgb(colors.green)
      // Green dots exist in both themes (dark: live signal; light:
      // deep green #006b43 at low alpha). Re-roll which dots are green
      // so a theme flip does not leave a stale pattern.
      const rand = mulberry32(darkRef.current ? 7 : 13)
      for (const d of loop.dots) d.green = rand() < (darkRef.current ? 0.06 : 0.05)
    }

    const draw = (t: number) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, loop.w, loop.h)
      const darkMode = darkRef.current
      for (const d of loop.dots) {
        // Slow drift + gentle sine wobble; wrap at the edges.
        d.x += d.vx + Math.sin(t * 0.0002 * d.speed + d.phase) * 0.05
        d.y += d.vy + Math.cos(t * 0.00016 * d.speed + d.phase) * 0.04
        if (d.x < -4) d.x = loop.w + 4
        else if (d.x > loop.w + 4) d.x = -4
        if (d.y < -4) d.y = loop.h + 4
        else if (d.y > loop.h + 4) d.y = -4
        // Pointer gently repels nearby dots (concept 01), fine
        // pointer only — pointer.x stays off-screen otherwise.
        if (pointer.active) {
          const dx = d.x - pointer.x
          const dy = d.y - pointer.y
          const dist2 = dx * dx + dy * dy
          if (dist2 < 8100 && dist2 > 0.01) {
            const dist = Math.sqrt(dist2)
            const push = ((90 - dist) / 90) * 0.6
            d.x += (dx / dist) * push
            d.y += (dy / dist) * push
          }
        }
        const tw = 0.55 + 0.45 * Math.sin(t * 0.001 * d.speed + d.phase)
        const [r, g, b] = d.green ? palette.green : palette.violet
        const alpha = (darkMode ? 0.5 : 0.38) * tw
        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`
        ctx.beginPath()
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2)
        ctx.fill()
      }
      if (!loop.ready) {
        loop.ready = true
        canvas.classList.add('is-ready')
      }
    }

    const tick = (t: number) => {
      if (!loop.running) return
      draw(t)
      loop.raf = requestAnimationFrame(tick)
    }
    const start = () => {
      if (loop.running || !loop.visible || document.hidden) return
      loop.running = true
      loop.raf = requestAnimationFrame(tick)
    }
    const stop = () => {
      loop.running = false
      if (loop.raf) cancelAnimationFrame(loop.raf)
      loop.raf = 0
    }

    const onPointer = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return
      const rect = canvas.getBoundingClientRect()
      pointer.x = e.clientX - rect.left
      pointer.y = e.clientY - rect.top
      pointer.active = true
    }
    const onPointerLeave = () => {
      pointer.active = false
      pointer.x = -9999
      pointer.y = -9999
    }
    const onVis = () => {
      if (document.hidden) stop()
      else start()
    }
    const io = new IntersectionObserver(([entry]) => {
      loop.visible = entry.isIntersecting
      if (loop.visible) start()
      else stop()
    })
    const mo = new MutationObserver((mutations) => {
      for (const m of mutations) {
        if (m.type === 'attributes' && m.attributeName === 'data-theme') recolor()
      }
    })
    const ro = new ResizeObserver(resize)

    resize()
    recolor()
    io.observe(hero)
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    ro.observe(hero)
    hero.addEventListener('pointermove', onPointer)
    hero.addEventListener('pointerleave', onPointerLeave)
    document.addEventListener('visibilitychange', onVis)
    start()
    return () => {
      stop()
      io.disconnect()
      mo.disconnect()
      ro.disconnect()
      hero.removeEventListener('pointermove', onPointer)
      hero.removeEventListener('pointerleave', onPointerLeave)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [mounted])

  if (!mounted) return null
  return <canvas ref={canvasRef} className="hero-dotfield" aria-hidden="true" />
}
