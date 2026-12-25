import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { SCALE, SPRITE_H, SPRITE_W, makeSprites } from './sprites'

const W = SPRITE_W * SCALE
const H = SPRITE_H * SCALE
// where the bite lands, in px from the sprite's top left
const BITE = { x: (SPRITE_W - 3) * SCALE, y: (SPRITE_H - 13) * SCALE }

/**
 * A random section's lower edge, as a point in the document: the line the mushroom stands on.
 * Re-measured whenever the page changes size.
 */
function useSpot() {
  const pick = useRef({ section: Math.random(), across: Math.random() })
  const [spot, setSpot] = useState<{ x: number; y: number } | null>(null)

  useEffect(() => {
    const measure = () => {
      const sections = [...document.querySelectorAll<HTMLElement>('main > section')]
      if (!sections.length) return
      const section = sections[Math.min(sections.length - 1, Math.floor(pick.current.section * sections.length))]
      const width = document.documentElement.clientWidth
      setSpot({
        x: Math.round(24 + pick.current.across * Math.max(0, width - W - 48)),
        y: Math.round(section.getBoundingClientRect().bottom + window.scrollY),
      })
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(document.body)
    return () => ro.disconnect()
  }, [])
  return spot
}

export default function Mushroom({ bitten, inert, onBite }: { bitten: boolean; inert: boolean; onBite: () => void }) {
  const spot = useSpot()
  const whole = useMemo(() => makeSprites(false), [])
  const bit = useMemo(() => makeSprites(true), [])
  const s = bitten ? bit : whole
  if (!spot) return null

  return createPortal(
    <div className="shroom-spot" style={{ left: spot.x, top: spot.y - H, width: W, height: H }}>
      <button
        type="button"
        aria-label="Do not eat"
        disabled={inert}
        onClick={onBite}
        className={`shroom ${bitten ? 'shroom-bitten' : ''}`}
      >
        <img src={s.base} alt="" width={W} height={H} draggable={false} />
        <img src={s.red} alt="" width={W} height={H} draggable={false} className="shroom-ghost shroom-red" />
        <img src={s.cyan} alt="" width={W} height={H} draggable={false} className="shroom-ghost shroom-cyan" />
      </button>
      {bitten && (
        <span aria-hidden className="shroom-crumbs" style={{ left: BITE.x, top: BITE.y }}>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <i key={i} style={{ '--i': i } as React.CSSProperties} />
          ))}
        </span>
      )}
    </div>,
    document.body,
  )
}
