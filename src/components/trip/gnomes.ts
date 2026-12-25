import { GNOME_H, GNOME_SCALE, GNOME_W, HATS, gnomeSheet, type Frame } from './gnomeSprites'

/** A strip of something the gnomes can stand on, in document coordinates. */
type Plat = { el: HTMLElement; x1: number; x2: number; y: number; line: boolean }
type Work = '' | 'nudge' | 'nibble' | 'push' | 'eat'
type Gnome = {
  x: number
  y: number
  vx: number
  vy: number
  dir: 1 | -1
  state: 'fall' | 'run' | 'work' | 'climb' | 'pull'
  plat: Plat | null
  work: Work
  timer: number
  next: number
  speed: number
  hat: string
  stride: number
  trail: { x: number; y: number } | null
  // climbing the edge of the screen, or pulling up onto a ledge
  goal: number
  ledge: Plat | null
  fromX: number
}
type Bite = { x: number; y: number; r: number; grow: number }

const G = 1800
const MAX_GNOMES = 10
const SPAWN_EVERY = 1.3
const MAX_PUSHED = 4
const MAX_BITES = 6
const EAT_AFTER = 14 // seconds after the first gnome appears

const rand = (a: number, b: number) => a + Math.random() * (b - a)
const pick = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)]

/**
 * Runs the gnomes: they pour out of the mushroom, run along the tops of real page elements,
 * jump between them, and nudge, nibble and push things as they go. Every change they make to the
 * page is an inline style or an animation this class tags, so `stop()` puts everything back.
 */
export class Gnomes {
  private ctx: CanvasRenderingContext2D
  private gnomes: Gnome[] = []
  private plats: Plat[] = []
  private bites = new Map<HTMLElement, Bite[]>()
  private growing = new Set<HTMLElement>()
  private touched = new Set<HTMLElement>()
  private pushed = 0
  private spawned = 0
  private clock = 0
  private spawnAt = 0
  private shroomEaten = false
  private refreshTimer = 0
  private dpr: number
  private w = 0
  private h = 0

  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d')!
    this.dpr = Math.min(window.devicePixelRatio || 1, 1.5)
    this.resize()
    this.refresh()
    this.refreshTimer = window.setInterval(() => this.refresh(), 500)
    window.addEventListener('resize', this.onResize)
  }

  private onResize = () => {
    this.resize()
    this.refresh()
  }

  private resize() {
    this.w = window.innerWidth
    this.h = window.innerHeight
    this.canvas.width = Math.round(this.w * this.dpr)
    this.canvas.height = Math.round(this.h * this.dpr)
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0)
    this.ctx.imageSmoothingEnabled = false
  }

  /** Everything with a top edge worth standing on */
  private refresh() {
    const sy = window.scrollY
    const vw = document.documentElement.clientWidth
    const out: Plat[] = []
    const add = (el: HTMLElement, line: boolean) => {
      const r = el.getBoundingClientRect()
      if (r.width < 36 || r.height < 8) return
      out.push({ el, x1: line ? 0 : r.left, x2: line ? vw : r.right, y: r.top + sy, line })
    }
    document.querySelectorAll<HTMLElement>('main > section, footer').forEach((el) => add(el, true))
    document
      .querySelectorAll<HTMLElement>('main .card, main .btn, main .chip, main h1, main h2, main h3, main img, main .label')
      .forEach((el) => add(el, false))
    out.push({ el: document.body, x1: 0, x2: vw, y: document.documentElement.scrollHeight, line: true })
    // a gnome keeps standing on the same element across a refresh
    for (const g of this.gnomes) if (g.plat) g.plat = out.find((p) => p.el === g.plat!.el) ?? null
    this.plats = out
  }

  private live(p: Plat) {
    if (p.el === document.body) return p
    const r = p.el.getBoundingClientRect()
    return { ...p, x1: p.line ? 0 : r.left, x2: p.line ? document.documentElement.clientWidth : r.right, y: r.top + window.scrollY }
  }

  private spawn() {
    const spot = document.querySelector('.shroom-spot')?.getBoundingClientRect()
    const x = spot ? spot.left + spot.width * 0.8 : this.w / 2
    const y = spot ? spot.top + window.scrollY + 14 : window.scrollY + 100
    this.gnomes.push({
      x, y, vx: rand(-140, 140), vy: -rand(380, 520), dir: Math.random() < 0.5 ? 1 : -1, state: 'fall', plat: null, work: '',
      timer: 0, next: rand(2, 5), speed: rand(55, 105), hat: HATS[this.spawned % HATS.length], stride: 0, trail: null, goal: 0, ledge: null, fromX: 0,
    })
    this.spawned++
  }

  update(dt: number) {
    this.clock += dt
    if (this.spawned < MAX_GNOMES && this.clock >= this.spawnAt) {
      this.spawn()
      this.spawnAt = this.clock + SPAWN_EVERY
    }
    for (const g of this.gnomes) this.step(g, dt)
    // bites open over a moment instead of appearing
    for (const el of this.growing) {
      const bs = this.bites.get(el)!
      let done = true
      for (const b of bs) if (b.grow < 1) (b.grow = Math.min(1, b.grow + dt * 4)), (done = false)
      this.maskBites(el)
      if (done) this.growing.delete(el)
    }
  }

  private step(g: Gnome, dt: number) {
    g.trail = { x: g.x, y: g.y }
    if (g.state === 'fall') {
      const py = g.y
      g.vy += G * dt
      g.x += g.vx * dt
      g.y += g.vy * dt
      g.stride = 0
      if (g.vx) g.dir = g.vx > 0 ? 1 : -1
      if (g.ledge) {
        const l = this.live(g.ledge)
        const edge = g.x < (l.x1 + l.x2) / 2 ? l.x1 : l.x2
        if (g.vy > -60 && Math.abs(g.x - edge) < 16 && Math.abs(g.y - (l.y + 24)) < 16) {
          Object.assign(g, { state: 'pull', plat: g.ledge, ledge: null, vx: 0, vy: 0, timer: 0, fromX: edge })
          g.x = edge
          g.dir = edge === l.x1 ? 1 : -1
          return
        }
        if (g.vy > 0 && g.y > l.y + 60) g.ledge = null
      }
      if (g.vy > 0) {
        let best: Plat | null = null
        for (const p of this.plats) if (g.x >= p.x1 && g.x <= p.x2 && py <= p.y + 0.5 && g.y >= p.y && (!best || p.y < best.y)) best = p
        if (best) {
          g.y = best.y
          g.plat = best
          g.ledge = null
          g.state = 'run'
          g.vx = g.vy = 0
          g.next = rand(1.5, 4)
        }
      }
      return
    }

    const p = g.plat && this.live(g.plat)
    if (g.state === 'climb') return this.climb(g, dt)
    if (!p) {
      g.state = 'fall'
      return
    }
    if (g.state === 'pull') {
      // hang by the hands, then heave up and over the lip
      g.timer += dt
      const t = Math.min(1, g.timer / 0.9)
      g.stride = 0
      g.x = g.fromX + g.dir * 10 * Math.max(0, (t - 0.6) / 0.4)
      g.y = p.y + 24 * (1 - Math.min(1, Math.max(0, (t - 0.25) / 0.5)))
      if (t >= 1) Object.assign(g, { state: 'run', next: rand(1, 2.5) })
      return
    }
    g.y = p.y

    if (g.state === 'work') {
      g.timer -= dt
      g.stride += dt
      if (g.timer <= 0) {
        this.finishWork(g, p)
        g.state = g.state === 'work' ? 'run' : g.state
        g.work = ''
        g.next = rand(1.8, 4.5)
      }
      return
    }

    g.x += g.dir * g.speed * dt
    g.stride += dt * g.speed * 0.09
    g.next -= dt
    if (g.x < p.x1 + 6 || g.x > p.x2 - 6) {
      g.x = Math.min(p.x2 - 6, Math.max(p.x1 + 6, g.x))
      const atScreenEdge = g.x < 12 || g.x > document.documentElement.clientWidth - 12
      if (atScreenEdge && Math.random() < 0.7) return this.startClimb(g)
      if (!(Math.random() < 0.65 && this.jump(g, p))) g.dir = g.dir === 1 ? -1 : 1
      return
    }
    if (g.next <= 0) this.choose(g, p)
  }

  /** Scale the edge of the screen like a ladder, then step off onto whatever is up there. */
  private startClimb(g: Gnome) {
    const left = g.x < document.documentElement.clientWidth / 2
    g.x = left ? 8 : document.documentElement.clientWidth - 8
    g.dir = left ? 1 : -1
    g.state = 'climb'
    g.plat = null
    g.vx = g.vy = 0
    g.goal = g.y - rand(160, 700)
    g.stride = 0
  }

  private climb(g: Gnome, dt: number) {
    g.y -= 70 * dt
    g.stride += dt * 6
    if (g.y > g.goal) return
    // the highest section edge or card top within reach of where the climb ended
    const vw = document.documentElement.clientWidth
    let best: Plat | null = null
    for (const p of this.plats) {
      const l = this.live(p)
      if (l.el === document.body || g.x < l.x1 - 4 || g.x > l.x2 + 4) continue
      if (l.y <= g.y + 4 && l.y > g.y - 220 && (!best || l.y > this.live(best).y)) best = p
    }
    if (best) {
      const l = this.live(best)
      g.y = l.y
      g.x = g.dir === 1 ? Math.max(l.x1, 12) : Math.min(l.x2, vw - 12)
      Object.assign(g, { plat: best, state: 'run', next: rand(1, 3) })
    } else {
      // nothing up here: let go and drop inwards
      Object.assign(g, { state: 'fall', vx: g.dir * 90, vy: 0 })
    }
  }

  /** Jump for a ledge that is out of reach for a normal jump, and haul up by the hands. */
  private pullJump(g: Gnome, from: Plat) {
    const reach = this.plats.filter((p) => {
      if (p.el === from.el || p.line || p.el === document.body) return false
      const l = this.live(p)
      const rise = g.y - l.y
      const edge = g.x < (l.x1 + l.x2) / 2 ? l.x1 : l.x2
      return rise > 60 && rise < 230 && Math.abs(edge - g.x) < 180 && l.x2 - l.x1 > 40
    })
    if (!reach.length) return false
    const to = pick(reach)
    const l = this.live(to)
    const edge = g.x < (l.x1 + l.x2) / 2 ? l.x1 : l.x2
    const rise = g.y - (l.y + 24) // hands end up at the lip
    const vy = -Math.sqrt(2 * G * rise)
    const tApex = -vy / G
    Object.assign(g, { state: 'fall', plat: null, vy, vx: (edge - g.x) / tApex, ledge: to })
    return true
  }

  /** Aim a jump at a platform within reach. */
  private jump(g: Gnome, from: Plat) {
    const reach = this.plats.filter((p) => {
      if (p.el === from.el || p.el === document.body) return false
      const dy = p.y - g.y
      const gap = g.x < p.x1 ? p.x1 - g.x : g.x > p.x2 ? g.x - p.x2 : 0
      return dy > -150 && dy < 280 && gap < 220 && p.x2 - p.x1 > 40
    })
    if (!reach.length) return false
    const to = pick(reach)
    const tx = Math.min(to.x2 - 10, Math.max(to.x1 + 10, g.x + g.dir * 40))
    const dy = to.y - g.y
    const vy = -Math.sqrt(2 * G * (Math.max(0, -dy) + 70))
    const t = (-vy + Math.sqrt(vy * vy + 2 * G * dy)) / G
    const vx = (tx - g.x) / t
    if (!isFinite(vx) || Math.abs(vx) > 420) return false
    Object.assign(g, { state: 'fall', plat: null, vx, vy, ledge: null })
    return true
  }

  private shroom() {
    return this.shroomEaten ? null : document.querySelector<HTMLElement>('.shroom-spot')
  }

  /** What to do next, standing on something */
  private choose(g: Gnome, p: Plat) {
    const roll = Math.random()
    const small = p.x2 - p.x1 >= 60
    const mush = this.shroom()
    if (mush && this.clock > EAT_AFTER && p.line) {
      const r = mush.getBoundingClientRect()
      if (Math.abs(r.bottom + window.scrollY - p.y) < 4 && Math.abs(g.x - (r.left + r.width * 0.7)) < 420) {
        // walk to it, then eat it
        g.dir = g.x < r.left + r.width * 0.7 ? 1 : -1
        g.next = 0.2
        if (Math.abs(g.x - (r.left + r.width * 0.7)) < 24) this.begin(g, 'eat', 2.4)
        return
      }
    }
    if (!p.line && small && roll < 0.2) return this.begin(g, 'nudge', 0.7)
    if (!p.line && small && roll < 0.42) return this.begin(g, 'nibble', 1.5)
    if (!p.line && roll < 0.5 && this.pushed < MAX_PUSHED && p.el.matches('.chip, .btn, .label')) return this.begin(g, 'push', 0.8)
    if (roll < 0.55 && this.pullJump(g, p)) return
    if (roll < 0.7 && this.jump(g, p)) return
    if (roll > 0.82 && roll < 0.88) return this.startClimbIfNear(g)
    g.next = rand(1.5, 4)
    if (roll > 0.9) g.dir = g.dir === 1 ? -1 : 1
  }

  /** Wander to the nearest screen edge, where the climb starts. */
  private startClimbIfNear(g: Gnome) {
    g.dir = g.x < document.documentElement.clientWidth / 2 ? -1 : 1
    g.next = 0.1
  }

  private begin(g: Gnome, work: Work, secs: number) {
    g.state = 'work'
    g.work = work
    g.timer = secs
    g.stride = 0
  }

  private finishWork(g: Gnome, p: Plat) {
    const el = p.el
    if (g.work === 'nudge') this.nudge(el)
    if (g.work === 'nibble') this.nibble(el, g.x - p.x1 + (el.getBoundingClientRect().left - p.x1), rand(8, 13))
    if (g.work === 'push') {
      this.push(el, g.dir)
      g.state = 'fall'
      g.plat = null
      g.vx = g.dir * 60
      g.vy = 0
    }
    if (g.work === 'eat') this.eatMushroom()
  }

  private anim(el: HTMLElement, keyframes: Keyframe[], options: KeyframeAnimationOptions) {
    this.touched.add(el)
    const a = el.animate(keyframes, { composite: 'add', ...options })
    a.id = 'trip'
  }

  private nudge(el: HTMLElement) {
    const s = Math.random() < 0.5 ? 1 : -1
    this.anim(
      el,
      [
        { translate: '0 0', rotate: '0deg' },
        { translate: `${7 * s}px 0`, rotate: `${1.4 * s}deg`, offset: 0.25 },
        { translate: `${-3 * s}px 0`, rotate: `${-0.7 * s}deg`, offset: 0.6 },
        { translate: '0 0', rotate: '0deg' },
      ],
      { duration: 700, easing: 'ease-out' },
    )
  }

  private push(el: HTMLElement, dir: number) {
    this.pushed++
    this.anim(
      el,
      [
        { translate: '0 0', rotate: '0deg' },
        { translate: `${dir * 14}px 0`, rotate: `${dir * 8}deg`, offset: 0.2 },
        { translate: `${dir * rand(40, 90)}px ${rand(90, 230)}px`, rotate: `${dir * rand(35, 80)}deg` },
      ],
      { duration: 900, easing: 'cubic-bezier(0.55, 0, 1, 0.6)', fill: 'forwards' },
    )
  }

  /** Bite out of the top edge of el, `x` px from its left. */
  private nibble(el: HTMLElement, x: number, r: number) {
    const rect = el.getBoundingClientRect()
    const bs = this.bites.get(el) ?? []
    const limit = Math.min(r, rect.height * 0.45)
    const area = bs.reduce((s, b) => s + Math.PI * b.r * b.r, 0)
    if (bs.length >= MAX_BITES || area + Math.PI * limit * limit > rect.width * rect.height * 0.15) return
    bs.push({ x: Math.min(rect.width, Math.max(0, x)), y: 0, r: limit, grow: 0 })
    this.bites.set(el, bs)
    this.growing.add(el)
    this.touched.add(el)
  }

  private maskBites(el: HTMLElement) {
    const layers = (this.bites.get(el) ?? []).map(
      (b) => `radial-gradient(circle at ${b.x}px ${b.y}px, transparent ${b.r * b.grow}px, #000 ${b.r * b.grow + 0.7}px)`,
    )
    el.style.maskImage = layers.join(',')
    el.style.maskComposite = 'intersect'
  }

  private eatMushroom() {
    const el = document.querySelector<HTMLElement>('.shroom-spot')
    if (!el) return
    const r = el.getBoundingClientRect()
    const n = this.bites.get(el)?.length ?? 0
    this.nibble(el, r.width * (0.55 + 0.1 * n), 12)
    if (n >= 3) {
      this.shroomEaten = true
      el.style.transition = 'opacity 600ms'
      el.style.opacity = '0'
      this.touched.add(el)
    }
  }

  draw(dt: number) {
    const { ctx, w, h } = this
    const sy = window.scrollY
    // fade instead of clear, so each gnome drags a few ghosts behind it
    ctx.globalCompositeOperation = 'destination-out'
    ctx.fillStyle = `rgba(0 0 0 / ${1 - Math.exp(-dt / 0.22)})`
    ctx.fillRect(0, 0, w, h)
    ctx.globalCompositeOperation = 'source-over'
    for (const g of this.gnomes) {
      const sx = g.x
      const fy = g.y - sy
      if (fy < -80 || fy > h + 80) continue
      let frame: Frame = 0
      if (g.state === 'fall' || g.state === 'pull') frame = 3
      else if (g.state === 'climb') frame = (Math.floor(g.stride) % 2 ? 2 : 1) as Frame
      else if (g.state === 'work') frame = g.work === 'nibble' || g.work === 'eat' ? (Math.floor(g.stride * 6) % 2 ? 4 : 0) : g.work === 'push' ? 1 : 0
      else frame = (Math.floor(g.stride) % 2 ? 2 : 1) as Frame
      if (g.trail && (g.state === 'fall' || g.state === 'run')) {
        ctx.globalCompositeOperation = 'lighter'
        ctx.strokeStyle = g.hat
        ctx.globalAlpha = 0.6
        ctx.lineWidth = 3
        ctx.beginPath()
        ctx.moveTo(g.trail.x, g.trail.y - sy - 18)
        ctx.lineTo(sx, fy - 18)
        ctx.stroke()
        ctx.globalAlpha = 1
        ctx.globalCompositeOperation = 'source-over'
      }
      ctx.save()
      ctx.translate(Math.round(sx), Math.round(fy))
      ctx.scale(g.dir, 1)
      ctx.drawImage(gnomeSheet(g.hat), frame * GNOME_W, 0, GNOME_W, GNOME_H, -(GNOME_W * GNOME_SCALE) / 2, -GNOME_H * GNOME_SCALE, GNOME_W * GNOME_SCALE, GNOME_H * GNOME_SCALE)
      ctx.restore()
    }
  }

  /** Put the page back exactly as it was. */
  stop() {
    window.clearInterval(this.refreshTimer)
    window.removeEventListener('resize', this.onResize)
    for (const el of this.touched) {
      el.getAnimations().forEach((a) => a.id === 'trip' && a.cancel())
      for (const prop of ['mask-image', 'mask-composite', 'opacity', 'transition']) el.style.removeProperty(prop)
    }
    this.touched.clear()
  }
}
