import { useEffect, useRef } from 'react'
import { Gnomes } from './gnomes'

const GNOME_AT = 20_000 // ms into the trip
const GHOSTS = 6
const GHOST_LAG = 70 // ms between one ghost cursor and the next

const clamp = (v: number, lim: number) => Math.max(-lim, Math.min(lim, v))

/**
 * Stage 1 of the trip: light that stays behind whatever moves.
 *  - a canvas that fades slowly instead of clearing, so the cursor, scrolling and drifting lights leave streaks
 *  - ghost cursors that follow the real one a beat late
 *  - CSS variables that give every text run and box a coloured, lingering offset (the page smears)
 * Everything scales with `getIntensity()` (0 to 1) and slows to nothing if the machine can't keep up.
 */
export default function TripEffects({ getIntensity, getElapsed }: { getIntensity: () => number; getElapsed: () => number }) {
  const gnomeCanvas = useRef<HTMLCanvasElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const ghostsRef = useRef<(SVGSVGElement | null)[]>([])

  useEffect(() => {
    const canvas = canvasRef.current!
    const ctx = canvas.getContext('2d')!
    const root = document.documentElement
    let dpr = Math.min(window.devicePixelRatio || 1, 1.5)
    const size = () => {
      canvas.width = Math.round(window.innerWidth * dpr)
      canvas.height = Math.round(window.innerHeight * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.lineCap = 'round'
    }
    size()
    root.dataset.trip = ''

    let px = -1
    let py = -1
    let seen = false
    const history: { x: number; y: number; t: number }[] = []
    const onMove = (e: PointerEvent) => {
      px = e.clientX
      py = e.clientY
      seen = true
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('resize', size)

    const drifters = Array.from({ length: 4 }, (_, i) => ({
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      a: Math.random() * Math.PI * 2,
      seed: i * 1.7 + Math.random(),
    }))

    let last = performance.now()
    let lx = -1
    let ly = -1
    let travelled = 0
    let scrollY = window.scrollY
    let scrollVel = 0
    let pvx = 0
    let pvy = 0
    let frame = 0
    let slow = 0
    let lite = false
    let n = 0
    let raf = 0

    const streak = (x1: number, y1: number, x2: number, y2: number, hue: number, width: number, alpha: number) => {
      ctx.strokeStyle = `hsl(${hue} 100% 62% / ${alpha})`
      ctx.lineWidth = width
      ctx.beginPath()
      ctx.moveTo(x1, y1)
      ctx.lineTo(x2, y2)
      ctx.stroke()
    }

    let gnomes: Gnomes | null = null
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick)
      const dt = Math.min((now - last) / 1000, 0.05)
      if (dt <= 0) return
      last = now
      const k = getIntensity()
      if (!gnomes && getElapsed() > GNOME_AT) gnomes = new Gnomes(gnomeCanvas.current!)
      if (gnomes) {
        gnomes.update(dt)
        gnomes.draw(dt)
      }

      // a laptop that can't keep up gets the cheap version, for good
      frame += (dt - frame) * 0.1
      slow = frame > 0.026 ? slow + dt : Math.max(0, slow - dt)
      // first the page trail gets thinner, then it goes
      if (slow > 0.8) root.dataset.tripThin = ''
      if (!lite && slow > 2.5) {
        lite = true
        root.dataset.tripLite = ''
      }

      // fade: slower as the trip deepens, so streaks hang around
      ctx.globalCompositeOperation = 'destination-out'
      ctx.fillStyle = `rgba(0 0 0 / ${1 - Math.exp(-dt / (0.5 + 1.6 * k))})`
      ctx.fillRect(0, 0, window.innerWidth, window.innerHeight)
      ctx.globalCompositeOperation = 'lighter'

      // the cursor: a streak behind it, and a longer light-streak along its heading
      let pvx0 = 0
      let pvy0 = 0
      if (seen && lx >= 0 && (px !== lx || py !== ly)) {
        const dx = px - lx
        const dy = py - ly
        const dist = Math.hypot(dx, dy)
        travelled += dist
        const hue = (now * 0.04 + travelled * 0.25) % 360
        const speed = dist / dt
        pvx0 = dx / dt
        pvy0 = dy / dt
        if (!lite) {
          ctx.shadowColor = `hsl(${hue} 100% 60%)`
          ctx.shadowBlur = 14 * k
        }
        streak(lx, ly, px, py, hue, 2 + Math.min(speed * 0.008, 9) * k, 0.25 + 0.55 * k)
        ctx.shadowBlur = 0
        const len = Math.min(speed * 0.12, 240) * k
        if (len > 4) streak(px, py, px - (dx / dist) * len, py - (dy / dist) * len, hue + 60, 1.2, 0.5 * k)
      }
      lx = px
      ly = py
      pvx += (pvx0 - pvx) * (1 - Math.exp(-dt / (pvx0 ? 0.1 : 0.6)))
      pvy += (pvy0 - pvy) * (1 - Math.exp(-dt / (pvy0 ? 0.1 : 0.6)))

      // lights that wander on their own, so a still cursor still leaves something
      if (k > 0.12) {
        for (const d of drifters) {
          const ox = d.x
          const oy = d.y
          d.a += Math.sin(now * 0.0007 + d.seed) * 1.6 * dt
          const v = 120 + 120 * k
          d.x += Math.cos(d.a) * v * dt
          d.y += Math.sin(d.a) * v * dt
          if (d.x < 0 || d.x > window.innerWidth) d.a = Math.PI - d.a
          if (d.y < 0 || d.y > window.innerHeight) d.a = -d.a
          d.x = Math.min(window.innerWidth, Math.max(0, d.x))
          d.y = Math.min(window.innerHeight, Math.max(0, d.y))
          streak(ox, oy, d.x, d.y, (now * 0.03 + d.seed * 90) % 360, 2.5, 0.35 * k)
        }
      }

      // scrolling throws vertical streaks and smears the page
      const dy = window.scrollY - scrollY
      scrollY = window.scrollY
      const inst = dy / dt
      scrollVel += (inst - scrollVel) * (1 - Math.exp(-dt / (Math.abs(inst) > Math.abs(scrollVel) ? 0.1 : 0.7)))
      if (Math.abs(dy) > 3 && k > 0.1) {
        const count = Math.min(6, Math.ceil(Math.abs(dy) / 14))
        for (let i = 0; i < count; i++) {
          const x = Math.random() * window.innerWidth
          const y = Math.random() * window.innerHeight
          streak(x, y, x, y - Math.sign(dy) * Math.min(Math.abs(dy) * 6, 260), Math.random() * 360, 1.5, 0.45 * k)
        }
      }

      // ghost cursors trail the real one
      history.push({ x: px, y: py, t: now })
      while (history.length > 2 && now - history[0].t > GHOSTS * GHOST_LAG + 200) history.shift()
      const shown = seen ? Math.max(1, Math.round(1 + (GHOSTS - 1) * k)) : 0
      ghostsRef.current.forEach((g, i) => {
        if (!g) return
        if (i >= shown) {
          g.style.opacity = '0'
          return
        }
        const want = now - (i + 1) * GHOST_LAG
        let h = history[0]
        for (const p of history) {
          if (p.t > want) break
          h = p
        }
        g.style.transform = `translate3d(${h.x}px,${h.y}px,0)`
        g.style.opacity = String(0.7 * (1 - i / GHOSTS) * Math.min(1, k * 3))
        g.style.color = `hsl(${(now * 0.05 + i * 45) % 360} 100% 62%)`
      })

      // the page's own afterimage, applied through CSS variables
      if (!lite && ++n % 2 === 0) {
        const tx = Math.sin(now * 0.0009) * 5 * k + clamp(-pvx * 0.012, 10) * k
        const ty = Math.cos(now * 0.0007) * 4 * k + clamp(-pvy * 0.012, 10) * k
        root.style.setProperty('--tx', `${tx.toFixed(1)}px`)
        root.style.setProperty('--ty', `${ty.toFixed(1)}px`)
        root.style.setProperty('--ca', `${(0.4 + 2.2 * k).toFixed(2)}px`)
        root.style.setProperty('--k', k.toFixed(2))
      }
      // scrolling leaves a trail behind everything that moves: a stack of coloured echoes of the whole page
      if (!lite) {
        const sy = clamp(scrollVel * 0.04, 48) * k
        if (Math.abs(sy) > 0.6) {
          root.style.setProperty('--sy', `${sy.toFixed(1)}px`)
          root.dataset.tripSmear = ''
        } else delete root.dataset.tripSmear
      }
    }
    raf = requestAnimationFrame(tick)

    return () => {
      cancelAnimationFrame(raf)
      gnomes?.stop()
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('resize', size)
      delete root.dataset.trip
      delete root.dataset.tripLite
      delete root.dataset.tripSmear
      delete root.dataset.tripThin
      for (const v of ['--tx', '--ty', '--ca', '--k', '--sy']) root.style.removeProperty(v)
    }
    // the intensity function is stable for a trip
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div aria-hidden className="trip-layer">
      <canvas ref={canvasRef} className="trip-canvas" />
      <canvas ref={gnomeCanvas} className="trip-canvas trip-gnomes" />
      {Array.from({ length: GHOSTS }, (_, i) => (
        <svg
          key={i}
          ref={(el) => {
            ghostsRef.current[i] = el
          }}
          className="trip-ghost"
          width="18"
          height="22"
          viewBox="0 0 14 21"
        >
          <path d="M0 0v17l4.5-4 3 7 2.5-1-3-7H13z" fill="currentColor" />
        </svg>
      ))}
    </div>
  )
}
