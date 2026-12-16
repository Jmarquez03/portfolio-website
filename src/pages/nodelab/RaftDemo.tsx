import { useEffect, useReducer, useRef, useState } from 'react'
import { prefersReducedMotion } from '../../hooks'
import { createSim, setIsolated, setUp, step, write, type RaftNode, type Sim } from './raftSim'

const AT: Record<string, { x: number; y: number }> = {
  n1: { x: 200, y: 70 },
  n2: { x: 330, y: 280 },
  n3: { x: 70, y: 280 },
}
const EDGES = [['n1', 'n2'], ['n2', 'n3'], ['n3', 'n1']] as const
const CANDIDATE = '#e8c468'

const roleOf = (n: RaftNode) => (!n.up ? 'down' : n.role)
const colorOf = (n: RaftNode) =>
  !n.up ? 'var(--color-line-strong)' : n.role === 'leader' ? 'var(--color-accent)' : n.role === 'candidate' ? CANDIDATE : 'var(--color-muted)'

const control =
  'min-h-11 rounded-lg border border-line-strong px-3 text-sm text-ink transition-colors hover:border-muted disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:border-line-strong'

function Cluster({ sim }: { sim: Sim }) {
  const still = prefersReducedMotion()
  return (
    <svg viewBox="0 0 400 350" className="mx-auto block w-full max-w-md" role="img" aria-label="Three Raft nodes and the messages between them">
      {EDGES.map(([a, b]) => {
        const cut = sim.nodes.some((n) => (n.id === a || n.id === b) && (!n.up || n.isolated))
        return (
          <line key={a + b} x1={AT[a].x} y1={AT[a].y} x2={AT[b].x} y2={AT[b].y} stroke="var(--color-line-strong)" strokeWidth="1.5" strokeDasharray={cut ? '3 7' : undefined} opacity={cut ? 0.6 : 1} />
        )
      })}
      {!still &&
        sim.messages.map((m) => {
          const from = AT[m.from]
          const to = AT[m.to]
          const blocked = sim.nodes.some((n) => (n.id === m.from && n.isolated) || (n.id === m.to && (n.isolated || !n.up)))
          if (blocked) return null
          const t = Math.min(1, (sim.now - m.sent) / (m.due - m.sent))
          const b = m.body
          const reply = b.kind === 'voteReply' || b.kind === 'appendReply'
          const data = b.kind === 'append' && b.entries.length > 0
          return (
            <circle
              key={m.id}
              cx={from.x + (to.x - from.x) * t}
              cy={from.y + (to.y - from.y) * t}
              r={data ? 7 : reply ? 3.5 : 5}
              fill={b.kind === 'vote' || b.kind === 'voteReply' ? CANDIDATE : 'var(--color-accent)'}
              opacity={reply ? 0.55 : 1}
            />
          )
        })}
      {sim.nodes.map((n) => {
        const { x, y } = AT[n.id]
        const c = colorOf(n)
        return (
          <g key={n.id}>
            {n.isolated && <circle cx={x} cy={y} r="60" fill="none" stroke={c} strokeDasharray="4 6" opacity="0.7" />}
            <circle cx={x} cy={y} r="48" fill="var(--color-surface-2)" stroke={c} strokeWidth={n.role === 'leader' && n.up ? 2.5 : 1.5} strokeDasharray={n.up ? undefined : '5 5'} />
            <text x={x} y={y - 6} textAnchor="middle" fontSize="20" fontWeight="600" fill={n.up ? 'var(--color-ink)' : 'var(--color-muted)'} fontFamily="var(--font-mono)">
              {n.id}
            </text>
            <text x={x} y={y + 16} textAnchor="middle" fontSize="12" fill={c === 'var(--color-line-strong)' ? 'var(--color-muted)' : c} fontFamily="var(--font-mono)">
              {roleOf(n)}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

export default function RaftDemo() {
  const sim = useRef<Sim>(null)
  sim.current ??= createSim()
  const [, render] = useReducer((x: number) => x + 1, 0)
  const [paused, setPaused] = useState(false)
  const [visible, setVisible] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const counter = useRef(0)

  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting))
    io.observe(box.current!)
    return () => io.disconnect()
  }, [])

  useEffect(() => {
    if (paused || !visible) return
    let frame = 0
    let last = performance.now()
    const tick = (t: number) => {
      // a background tab can skip seconds; don't replay them all at once
      step(sim.current!, Math.min(t - last, 100))
      last = t
      render()
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [paused, visible])

  const s = sim.current
  const act = (f: () => void) => () => {
    f()
    render()
  }

  return (
    <div ref={box} className="card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line py-2 pl-5 pr-2">
        <p className="label">raftkv · 3 nodes · simulated in your browser</p>
        <div className="flex gap-2">
          <button type="button" className={control} onClick={() => setPaused((p) => !p)}>
            {paused ? 'Resume' : 'Pause'}
          </button>
          <button
            type="button"
            className={control}
            onClick={act(() => {
              sim.current = createSim()
              counter.current = 0
              setPaused(false)
            })}
          >
            Reset
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2">
        <div className="border-b border-line p-5 lg:border-b-0 lg:border-r">
          <Cluster sim={s} />
          <ul className="mt-4 flex flex-wrap justify-center gap-x-5 gap-y-1 text-xs text-muted">
            <li><span aria-hidden className="mr-2 inline-block size-2 rounded-full bg-accent" />heartbeats and log entries</li>
            <li><span aria-hidden className="mr-2 inline-block size-2 rounded-full" style={{ background: CANDIDATE }} />votes</li>
          </ul>
        </div>

        <ul className="divide-y divide-line">
          {s.nodes.map((n) => (
            <li key={n.id} className="p-5">
              <div className="flex items-baseline justify-between gap-3 font-mono text-sm">
                <span>
                  <span className="text-ink">{n.id}</span>{' '}
                  <span className="text-muted">
                    {roleOf(n)}
                    {n.isolated && ', cut off'}
                  </span>
                </span>
                <span className="num text-xs text-muted">term {n.term}</span>
              </div>
              <ol className="mt-3 flex min-h-7 flex-wrap gap-1.5" aria-label={`${n.id} log`}>
                {n.log.length === 1 && <li className="py-1 text-xs text-muted">empty log</li>}
                {n.log.slice(1).slice(-8).map((e, i) => {
                  const index = Math.max(1, n.log.length - 8) + i
                  const done = index <= n.commit
                  return (
                    <li
                      key={`${index}-${e.term}`}
                      title={`index ${index}, term ${e.term}, ${done ? 'committed' : 'not committed'}`}
                      className={`rounded-md border px-2 py-1 font-mono text-xs ${done ? 'border-accent/50 bg-accent/10 text-ink' : 'border-dashed border-line-strong text-muted'}`}
                    >
                      {e.key}={e.value}
                      <span className="sr-only">{done ? ', committed' : ', not committed'}</span>
                    </li>
                  )
                })}
              </ol>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  className={control}
                  disabled={paused || !n.up || n.role !== 'leader'}
                  onClick={act(() => {
                    const i = ++counter.current
                    write(s, n.id, `k${i}`, `v${i}`)
                  })}
                >
                  Write<span className="sr-only"> to {n.id}</span>
                </button>
                <button type="button" className={control} onClick={act(() => setUp(s, n.id, !n.up))}>
                  {n.up ? 'Kill' : 'Restart'}<span className="sr-only"> {n.id}</span>
                </button>
                <button type="button" className={control} disabled={!n.up} onClick={act(() => setIsolated(s, n.id, !n.isolated))}>
                  {n.isolated ? 'Reconnect' : 'Cut off'}<span className="sr-only"> {n.id}</span>
                </button>
              </div>
            </li>
          ))}
        </ul>
      </div>

      <div className="grid grid-cols-1 border-t border-line lg:grid-cols-2">
        <div className="border-b border-line p-5 lg:border-b-0 lg:border-r">
          <h3 className="label">Client</h3>
          <ul className="mt-3 h-40 space-y-2 overflow-y-auto font-mono text-xs" aria-live="polite">
            {s.writes.length === 0 && <li className="text-muted">No writes yet. Wait for a leader, then press Write on it.</li>}
            {s.writes.map((w) => (
              <li key={w.id} className="flex justify-between gap-3">
                <span className="text-ink">
                  PUT {w.key}={w.value} → {w.node}
                </span>
                <span className={w.status === 'acknowledged' ? 'text-accent' : 'text-muted'}>{w.status}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="p-5">
          <h3 className="label">What just happened</h3>
          <ul className="mt-3 h-40 space-y-2 overflow-y-auto text-xs leading-relaxed">
            {s.events.length === 0 && <li className="text-muted">The nodes are waiting for an election timeout (1.5 to 3 seconds).</li>}
            {s.events.map((e) => (
              <li key={e.id} className="flex gap-3">
                <span className="num w-12 shrink-0 font-mono text-muted">{(e.at / 1000).toFixed(1)}s</span>
                <span className="text-ink/85">{e.text}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  )
}
