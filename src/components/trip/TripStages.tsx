import { useEffect, useRef } from 'react'

/** Seconds into the trip where each stage begins */
const DRIFT_AT = 20
const MELT_AT = 40
const MELT_FULL = 55
const FRACTAL_AT = 60
const COLLAPSE_AT = 68
export const TRIP_END = 75

const sm = (a: number, b: number, t: number) => {
  const x = Math.min(1, Math.max(0, (t - a) / (b - a)))
  return x * x * (3 - 2 * x)
}

const FW = 200
const FH = 125
const EYES = 9

/**
 * Stages 2 to 4 of the trip, all driven by elapsed time:
 * colours drift, then the page melts and sways, then a fractal and watching eyes fade in,
 * then the page collapses to a point and the screen goes black. Everything moves slowly:
 * nothing here changes brightness faster than a few times a minute.
 */
export default function TripStages({ getElapsed }: { getElapsed: () => number }) {
  const hue = useRef<HTMLDivElement>(null)
  const fractal = useRef<HTMLCanvasElement>(null)
  const eyes = useRef<HTMLCanvasElement>(null)
  const black = useRef<HTMLDivElement>(null)
  const blocker = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const root = document.documentElement
    const fctx = fractal.current!.getContext('2d')!
    const ectx = eyes.current!.getContext('2d')!
    const img = fctx.createImageData(FW, FH)
    const buf = document.createElement('canvas')
    buf.width = FW
    buf.height = FH
    const bctx = buf.getContext('2d')!
    const ew = (eyes.current!.width = window.innerWidth)
    const eh = (eyes.current!.height = window.innerHeight)
    const spots = Array.from({ length: EYES }, () => ({
      x: 0.08 + Math.random() * 0.84,
      y: 0.1 + Math.random() * 0.8,
      s: 0.7 + Math.random() * 1.1,
      blink: Math.random() * 6,
      born: Math.random(),
    }))
    let mx = ew / 2
    let my = eh / 2
    const onMove = (e: PointerEvent) => ((mx = e.clientX), (my = e.clientY))
    window.addEventListener('pointermove', onMove, { passive: true })

    let raf = 0
    let n = 0
    let last = performance.now()
    let slow = 0
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick)
      if (!hue.current || !black.current || !fractal.current) return
      const dt = Math.min((now - last) / 1000, 0.05)
      last = now
      slow = dt > 0.03 ? slow + dt : Math.max(0, slow - dt)
      const lite = slow > 2 || root.dataset.tripLite !== undefined
      const t = getElapsed() / 1000
      n++

      // colours drift, slowly, round the wheel
      const drift = sm(DRIFT_AT, DRIFT_AT + 15, t)
      hue.current!.style.cssText = `backdrop-filter:hue-rotate(${(((t - DRIFT_AT) * 14) % 360) * drift}deg) saturate(${1 + 0.9 * drift});opacity:${drift > 0 && !lite ? 1 : 0}`

      // the melt: a wobbling displacement of everything, plus a slow sway
      const melt = sm(MELT_AT, MELT_FULL, t)
      if (melt > 0) {
        root.dataset.tripMelt = ''
        if (n % 2 === 0) {
          root.style.setProperty('--m', melt.toFixed(3))
          root.style.setProperty('--sway', `${(Math.sin(t * 0.5) * 1.4 * melt).toFixed(2)}deg`)
          root.style.setProperty('--zoom', (1 + Math.sin(t * 0.37) * 0.04 * melt).toFixed(3))
        }
      } else delete root.dataset.tripMelt

      // fractal and eyes
      const f = sm(FRACTAL_AT, FRACTAL_AT + 6, t)
      fractal.current!.style.opacity = String(f * 0.85)
      if (f > 0 && n % 2 === 0) {
        const px = img.data
        const cr = -0.745 + 0.07 * Math.sin(t * 0.21)
        const ci = 0.115 + 0.07 * Math.cos(t * 0.17)
        const zoom = 1.4 - 0.5 * sm(FRACTAL_AT, TRIP_END, t)
        const iters = lite ? 24 : 42
        for (let y = 0; y < FH; y++)
          for (let x = 0; x < FW; x++) {
            let zr = ((x / FW - 0.5) * 3.2 * zoom * 0.9) / 1
            let zi = (y / FH - 0.5) * 2 * zoom
            let i = 0
            while (i < iters && zr * zr + zi * zi < 4) {
              const tr = zr * zr - zi * zi + cr
              zi = 2 * zr * zi + ci
              zr = tr
              i++
            }
            const o = (y * FW + x) * 4
            const v = i / iters
            const h = (v * 300 + t * 20) % 360
            // hsl to rgb, saturated
            const a = (h / 60) % 6
            const c = i === iters ? 0 : 255 * (0.35 + 0.65 * v)
            const xx = c * (1 - Math.abs((a % 2) - 1))
            const [r, g, b] = a < 1 ? [c, xx, 0] : a < 2 ? [xx, c, 0] : a < 3 ? [0, c, xx] : a < 4 ? [0, xx, c] : a < 5 ? [xx, 0, c] : [c, 0, xx]
            px[o] = r
            px[o + 1] = g
            px[o + 2] = b
            px[o + 3] = 255
          }
        bctx.putImageData(img, 0, 0)
        fctx.canvas.width = FW
        fctx.drawImage(buf, 0, 0)
      }
      ectx.clearRect(0, 0, ew, eh)
      if (f > 0) {
        for (const s of spots) {
          const a = sm(FRACTAL_AT + s.born * 8, FRACTAL_AT + s.born * 8 + 3, t)
          if (a <= 0) continue
          const cx = s.x * ew
          const cy = s.y * eh + Math.sin(t * 0.6 + s.x * 9) * 8
          const w = 46 * s.s
          const open = Math.min(1, Math.abs(Math.sin((t + s.blink) * 0.55)) * 6) // a slow blink
          ectx.globalAlpha = a * 0.92
          ectx.fillStyle = '#f4f1ea'
          ectx.beginPath()
          ectx.ellipse(cx, cy, w, w * 0.5 * open, 0, 0, Math.PI * 2)
          ectx.fill()
          if (open > 0.15) {
            const ang = Math.atan2(my - cy, mx - cx)
            const d = Math.min(w * 0.32, Math.hypot(mx - cx, my - cy) * 0.1)
            ectx.fillStyle = `hsl(${(t * 30 + s.x * 300) % 360} 80% 45%)`
            ectx.beginPath()
            ectx.arc(cx + Math.cos(ang) * d, cy + Math.sin(ang) * d, w * 0.3, 0, Math.PI * 2)
            ectx.fill()
            ectx.fillStyle = '#05050a'
            ectx.beginPath()
            ectx.arc(cx + Math.cos(ang) * d * 1.15, cy + Math.sin(ang) * d * 1.15, w * 0.13, 0, Math.PI * 2)
            ectx.fill()
          }
        }
      }

      // the collapse into the monitor: the page folds to a point, then black
      const c = sm(COLLAPSE_AT, TRIP_END - 0.5, t)
      if (c > 0) {
        root.dataset.tripEnd = ''
        root.style.setProperty('--collapse', c.toFixed(3))
        root.style.setProperty('--vy', `${window.scrollY + window.innerHeight / 2}px`)
        blocker.current!.style.display = 'block'
      }
      black.current!.style.opacity = String(sm(COLLAPSE_AT + 3, TRIP_END - 0.3, t))
    }
    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('pointermove', onMove)
      for (const a of ['tripMelt', 'tripEnd']) delete root.dataset[a]
      for (const v of ['--m', '--sway', '--zoom', '--collapse', '--vy']) root.style.removeProperty(v)
    }
  }, [getElapsed])

  return (
    <>
      <div ref={hue} aria-hidden className="trip-hue" />
      <canvas ref={fractal} aria-hidden width={FW} height={FH} className="trip-fractal" />
      <canvas ref={eyes} aria-hidden className="trip-eyes" />
      <div ref={black} aria-hidden className="trip-black" />
      <div ref={blocker} aria-hidden className="trip-blocker" />
    </>
  )
}
