/**
 * Ink theme transition, 2D canvas rebuild (2026-12-10).
 *
 * The look is the 2026-12-08 ink-bleed port's, the mechanism is not.
 * The old module (src/lib/ink-bleed/, deleted in Direction 1) morphed
 * between two html2canvas snapshots in a WebGL2 shader; its captures
 * froze the main thread, replayed stale transient UI, left the page
 * half-themed, and did nothing visible for ~0.9 s. This rebuild takes
 * no snapshot of the page at all and uses no WebGL2, so it works on
 * iPhone Safari and starts the instant the toggle is clicked.
 *
 * How it reads, frame by frame:
 *  1. A fixed fullscreen 2D canvas paints a blob of the NEW theme's
 *     background colour spreading from the toggle button. The edge is
 *     the old shader's shape, ported to polar samples: a domain-warped
 *     fbm blob plus direction-only lobes (so even a tiny drop is
 *     lopsided), ridged tendril filaments, paper-fibre feathering, a
 *     thinning band just behind the frontier, speckles ahead of it,
 *     and a pigment rim pooled at the edge.
 *  2. At the exact midpoint the blob covers the viewport, the canvas
 *     is painted solid (so coverage is guaranteed, never assumed), and
 *     the live DOM flips theme underneath, invisible.
 *  3. The overlay fades out onto the already-flipped page.
 *
 * Total 800 ms: 400 ms spread, 400 ms fade, flip at the midpoint.
 * Reduced motion never reaches here (App applies instantly instead).
 * A mid-spread click is queued by App, never interrupting the spread.
 * The canvas is pointer-events: none, so the toggle stays clickable.
 */

export type InkTheme = 'light' | 'dark'

export const INK_SPREAD_MS = 400
export const INK_FADE_MS = 400
export const INK_TOTAL_MS = INK_SPREAD_MS + INK_FADE_MS

/** Page background per theme, from capture.ts BACKGROUND of the old port. */
const INK_COLOR: Record<InkTheme, string> = {
  light: '#cfc2ba', // greige-plum light
  dark: '#0b0a14',
}

/**
 * Pigment rim pooled at the frontier, from params.ts RIM_COLOR of the
 * old port: a touch denser/brighter than the page it reveals onto, so
 * the rim reads as pooled pigment, not a flat edge.
 */
const RIM_COLOR: Record<InkTheme, string> = {
  light: 'rgb(247, 249, 255)',
  dark: 'rgb(8, 5, 20)',
}

/** Spread shape, from the old SPREAD + shader budgets. */
const SPREAD = {
  growth: 0.7,
  cleanupFrom: 0.45,
  cleanupReach: 0.4,
  cleanupPow: 2,
  lobeAmp: 0.22,
  blobAmp: 0.2,
  tendrilReach: 0.24,
  fibrePx: 1.8,
  speckPx: 18,
}

/* ---------- seeded value noise (visual only, no crypto) ---------- */

function hash2(x: number, y: number, seed: number): number {
  const h = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453
  return h - Math.floor(h)
}

function smooth(t: number): number {
  return t * t * (3 - 2 * t)
}

function vnoise(x: number, y: number, seed: number): number {
  const xi = Math.floor(x)
  const yi = Math.floor(y)
  const xf = x - xi
  const yf = y - yi
  const a = hash2(xi, yi, seed)
  const b = hash2(xi + 1, yi, seed)
  const c = hash2(xi, yi + 1, seed)
  const d = hash2(xi + 1, yi + 1, seed)
  const u = smooth(xf)
  const v = smooth(yf)
  return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1
}

function fbm(x: number, y: number, seed: number, octaves: number): number {
  let s = 0
  let amp = 0.5
  let norm = 0
  let px = x
  let py = y
  for (let i = 0; i < octaves; i++) {
    s += amp * vnoise(px, py, seed + i * 13.7)
    norm += amp
    px = px * 2.03 + 17.13
    py = py * 2.03 - 9.41
    amp *= 0.5
  }
  return s / norm
}

const clamp = (v: number, lo: number, hi: number): number =>
  v < lo ? lo : v > hi ? hi : v

const easeOutCubic = (p: number): number => 1 - Math.pow(1 - p, 3)

export interface InkTransition {
  /** Removes the canvas immediately. Safe to call after it settled. */
  cancel: () => void
}

export interface InkOptions {
  /** Click point, CSS px relative to the viewport. */
  origin: { x: number; y: number }
  /** Theme being revealed (the ink colour). */
  to: InkTheme
  /** Called exactly at the midpoint, under the fully opaque overlay. */
  onFlip: () => void
  /** Called after the fade, when the canvas is gone. */
  onDone: () => void
}

/**
 * Starts the ink transition. Returns null when a 2D context cannot be
 * created, so the caller can fall back to the CSS colour fade.
 */
export function startInkTransition(opts: InkOptions): InkTransition | null {
  const canvas = document.createElement('canvas')
  canvas.className = 'ink-overlay'
  canvas.setAttribute('aria-hidden', 'true')
  canvas.style.cssText =
    'position:fixed;inset:0;width:100vw;height:100vh;z-index:9998;' +
    'pointer-events:none;display:block;'
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  document.body.appendChild(canvas)

  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  let w = window.innerWidth
  let h = window.innerHeight
  const resize = () => {
    w = window.innerWidth
    h = window.innerHeight
    canvas.width = Math.max(1, Math.round(w * dpr))
    canvas.height = Math.max(1, Math.round(h * dpr))
  }
  resize()
  window.addEventListener('resize', resize)

  const seed = Math.random() * 100
  const seedX = (Math.random() - 0.5) * 4
  const seedY = (Math.random() - 0.5) * 4
  const ink = INK_COLOR[opts.to]
  const rim = RIM_COLOR[opts.to]
  const maxDist = () =>
    Math.hypot(
      Math.max(opts.origin.x, w - opts.origin.x),
      Math.max(opts.origin.y, h - opts.origin.y),
    )

  /* Tendril filaments: fixed angles for this toggle, each with its own
     length, width and gate, so the filaments fork and taper like the
     old shader's ridged-fbm tendrils. */
  const filaments: { angle: number; len: number; width: number; gate: number }[] = []
  const filamentCount = 9 + Math.floor(Math.random() * 4)
  for (let i = 0; i < filamentCount; i++) {
    filaments.push({
      angle: Math.random() * Math.PI * 2,
      len: 0.08 + Math.random() * 0.16,
      width: 0.05 + Math.random() * 0.07,
      gate: 0.4 + Math.random() * 0.6,
    })
  }

  /* Speckles ahead of the frontier: fixed per toggle, so they do not
     shimmer between frames. */
  const speckles: { angle: number; dist: number; r: number }[] = []
  for (let i = 0; i < 26; i++) {
    speckles.push({
      angle: Math.random() * Math.PI * 2,
      dist: 4 + Math.random() * (SPREAD.speckPx - 4),
      r: 0.8 + Math.random() * 1.4,
    })
  }

  const SAMPLES = 160
  const TWO_PI = Math.PI * 2

  /**
   * Frontier radius per direction at spread progress p (0..1) and time
   * t seconds. Mirrors the old shader's signed field: base radius times
   * the warped blob/lobe reach, plus tendrils, plus fibre feathering,
   * plus the cleanup term that guarantees full coverage at p = 1.
   */
  const radiusAt = (theta: number, p: number, t: number): number => {
    const e = easeOutCubic(p)
    const R = maxDist() * SPREAD.growth * e
    const dirX = Math.cos(theta)
    const dirY = Math.sin(theta)
    const drift = t * 0.15
    /* Large irregular blob: warped fbm in page space. */
    const qx = dirX * 2.4 + seedX + drift
    const qy = dirY * 2.4 + seedY - drift * 0.6
    const wx = fbm(qx, qy + 0.31 * t, seed, 3)
    const wy = fbm(qx + 5.2, qy + 1.3, seed + 4.1, 3)
    const blob = fbm(qx + 2.3 * wx, qy + 2.3 * wy, seed + 8.2, 5)
    /* Direction-only lobes, so even a tiny drop is lopsided. */
    const lq = dirX * 0.9 + seedY * 0.37 + 0.06 * t
    const lq2 = dirY * 0.9 + seedX * 0.37 - 0.05 * t
    const lobes =
      vnoise(lq, lq2, seed + 2.3) * 0.75 +
      vnoise(lq * 2.1 + 9.1, lq2 * 2.1 + 3.7, seed + 6.9) * 0.25
    const reach = clamp(
      1 + SPREAD.lobeAmp * 1.6 * lobes + SPREAD.blobAmp * 1.5 * blob,
      1 - (SPREAD.lobeAmp + SPREAD.blobAmp),
      1 + (SPREAD.lobeAmp + SPREAD.blobAmp),
    )
    let r = R * reach
    /* Tendrils: narrow Gaussian bumps at the filament angles, growing
       with the blob and tapering to a point at the tip. */
    for (const f of filaments) {
      let d = Math.abs(theta - f.angle)
      if (d > Math.PI) d = TWO_PI - d
      const along = Math.exp(-((d / f.width) * (d / f.width)))
      r += SPREAD.tendrilReach * R * f.gate * f.len * 4 * along * (0.3 + 0.7 * e)
    }
    /* Paper fibres: static-feeling high-frequency feathering. */
    r += vnoise(theta * 9.1, seed * 3.1, seed + 11.1) * SPREAD.fibrePx
    /* Cleanup: eats whatever the noise left behind, so the page is
       fully covered exactly at the end of the spread. */
    if (p > SPREAD.cleanupFrom) {
      const cp = (p - SPREAD.cleanupFrom) / (1 - SPREAD.cleanupFrom)
      r += SPREAD.cleanupReach * maxDist() * Math.pow(cp, SPREAD.cleanupPow)
    }
    return Math.max(0, r)
  }

  const buildPath = (p: number, t: number, scale: number): Path2D => {
    const path = new Path2D()
    const pts: { x: number; y: number }[] = []
    for (let i = 0; i < SAMPLES; i++) {
      const theta = (i / SAMPLES) * TWO_PI
      const r = radiusAt(theta, p, t) * scale
      pts.push({
        x: opts.origin.x + Math.cos(theta) * r,
        y: opts.origin.y + Math.sin(theta) * r,
      })
    }
    /* Smooth closed curve through the samples (midpoint quadratics). */
    const mid = (a: { x: number; y: number }, b: { x: number; y: number }) => ({
      x: (a.x + b.x) / 2,
      y: (a.y + b.y) / 2,
    })
    const first = mid(pts[0], pts[1])
    path.moveTo(first.x, first.y)
    for (let i = 1; i < SAMPLES; i++) {
      const curr = pts[i]
      const next = pts[(i + 1) % SAMPLES]
      const m = mid(curr, next)
      path.quadraticCurveTo(curr.x, curr.y, m.x, m.y)
    }
    path.closePath()
    return path
  }

  let raf = 0
  let done = false
  let flipped = false
  const start = performance.now()

  const cleanup = () => {
    if (done) return
    done = true
    cancelAnimationFrame(raf)
    window.removeEventListener('resize', resize)
    canvas.remove()
  }

  const frame = (now: number) => {
    if (done) return
    const elapsed = now - start
    if (elapsed < INK_SPREAD_MS) {
      const p = elapsed / INK_SPREAD_MS
      const t = elapsed / 1000
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, w, h)
      /* Diffusion haze: a faint, slightly larger wash ahead of the
         hard frontier, so the edge reads as pigment bleeding into
         wet paper rather than a flat cutout. */
      ctx.save()
      ctx.translate(opts.origin.x, opts.origin.y)
      ctx.scale(1.03, 1.03)
      ctx.translate(-opts.origin.x, -opts.origin.y)
      ctx.globalAlpha = 0.1
      ctx.fillStyle = ink
      ctx.fill(buildPath(p, t, 1))
      ctx.restore()
      /* Thinning band: a wide, faint stroke centred on the frontier,
         so the ink thins to ~0.6 density just behind the edge and
         the old theme shows through faintly there. */
      const path = buildPath(p, t, 1)
      ctx.globalAlpha = 0.28
      ctx.strokeStyle = ink
      ctx.lineWidth = 16
      ctx.lineJoin = 'round'
      ctx.stroke(path)
      /* Solid ink. */
      ctx.globalAlpha = 1
      ctx.fillStyle = ink
      ctx.fill(path)
      /* Pigment rim pooled at the frontier. */
      ctx.globalAlpha = 0.45
      ctx.strokeStyle = rim
      ctx.lineWidth = 2.5
      ctx.stroke(path)
      /* Speckles: isolated droplets just ahead of the frontier. */
      ctx.globalAlpha = 1
      ctx.fillStyle = ink
      for (const s of speckles) {
        const ahead = clamp(s.dist / SPREAD.speckPx, 0, 1)
        if (p < 0.15 || p > 0.95) continue
        const r = radiusAt(s.angle, p, t) + s.dist
        ctx.globalAlpha = 0.75 * (1 - ahead)
        ctx.beginPath()
        ctx.arc(
          opts.origin.x + Math.cos(s.angle) * r,
          opts.origin.y + Math.sin(s.angle) * r,
          s.r,
          0,
          TWO_PI,
        )
        ctx.fill()
      }
      ctx.globalAlpha = 1
      raf = requestAnimationFrame(frame)
      return
    }
    if (!flipped) {
      flipped = true
      /* Solid ink over the whole viewport first: coverage is
         guaranteed, never assumed, so the flip underneath can never
         leak a half-themed frame. */
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.globalAlpha = 1
      ctx.fillStyle = ink
      ctx.fillRect(0, 0, w, h)
      opts.onFlip()
    }
    const fp = (elapsed - INK_SPREAD_MS) / INK_FADE_MS
    if (fp >= 1) {
      cleanup()
      opts.onDone()
      return
    }
    canvas.style.opacity = String(Math.pow(1 - fp, 3))
    raf = requestAnimationFrame(frame)
  }

  raf = requestAnimationFrame(frame)

  return {
    cancel: () => {
      cleanup()
    },
  }
}
