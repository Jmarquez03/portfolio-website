import { Component, lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import { ORBS, type OrbId } from './orbs'

const LairScene = lazy(() => import('./LairScene'))

/** Real code from raftkv, the wizard's current work */
const SNIPPETS = [
  `func (n *Node) startElection() RequestVoteArgs {
	n.currentTerm++
	n.votedFor = n.nodeID
	n.role = Candidate
	n.persist() // before the vote requests go out
	n.resetElectionTimer()
	return RequestVoteArgs{Term: n.currentTerm}
}`,
  `canVote := n.votedFor == "" || n.votedFor == args.CandidateID
upToDate := args.LastLogTerm > lastTerm ||
	(args.LastLogTerm == lastTerm && args.LastLogIndex >= len(n.log)-1)
if canVote && upToDate {
	n.votedFor = args.CandidateID
	n.persist()
	return RequestVoteReply{Term: n.currentTerm, VoteGranted: true}
}`,
]
const TYPE_MS = 55

class GLBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}

/** If WebGL isn't there, a still picture of the same room */
function Still() {
  return (
    <svg aria-hidden viewBox="0 0 160 90" className="absolute inset-0 h-full w-full" preserveAspectRatio="xMidYMid slice" shapeRendering="crispEdges">
      <rect width="160" height="90" fill="#0a0612" />
      <rect y="62" width="160" height="28" fill="#241638" />
      <rect x="25" y="30" width="110" height="3" fill="#5a3a1e" />
      {ORBS.map((o, i) => (
        <g key={o.id}>
          <circle cx={42 + i * 19} cy="24" r="7" fill={o.color} fillOpacity="0.28" stroke={o.color} strokeOpacity="0.7" />
        </g>
      ))}
      <path d="M80 36 L68 70 L92 70 Z" fill="#6a35b5" />
      <circle cx="80" cy="42" r="5" fill="#f1c9a5" />
      <path d="M74 40 L80 22 L86 40 Z" fill="#5b2d9a" />
      <path d="M76 46 L80 58 L84 46 Z" fill="#f4f1ea" />
      <rect x="40" y="70" width="80" height="4" fill="#6d451f" />
    </svg>
  )
}

/**
 * The wizard's lair, seen from inside his monitor. `calm` is the safe path: no flicker, no moving glass effects.
 * Orbs lead to other worlds that aren't built yet; the last one lets you out.
 */
export default function Lair({ calm, instant, onReturn }: { calm: boolean; instant: boolean; onReturn: () => void }) {
  const [hovered, setHovered] = useState<OrbId | null>(null)
  const [unbuilt, setUnbuilt] = useState<OrbId | null>(null)
  const [leaving, setLeaving] = useState(false)
  const [text, setText] = useState('')
  const typing = useRef(0)
  const [visible, setVisible] = useState(instant)

  // fade up from black unless this is the calm, hard-cut path
  useEffect(() => {
    if (instant) return
    const id = requestAnimationFrame(() => setVisible(true))
    return () => cancelAnimationFrame(id)
  }, [instant])

  // type the snippets, one character at a time, forever
  useEffect(() => {
    let s = 0
    let i = 0
    let hold = 0
    const id = window.setInterval(() => {
      const src = SNIPPETS[s]
      if (hold > 0) {
        hold--
        typing.current = 0
        return
      }
      if (i >= src.length) {
        hold = 40
        i = 0
        s = (s + 1) % SNIPPETS.length
        setText('')
        return
      }
      i += src[i] === '\n' ? 2 : 1
      setText(src.slice(0, i))
      typing.current = 1
    }, TYPE_MS)
    return () => window.clearInterval(id)
  }, [])

  const pick = (id: OrbId) => {
    if (leaving) return
    if (id === 'return') {
      setLeaving(true)
      window.setTimeout(onReturn, 1000)
    } else setUnbuilt(id)
  }

  const world = unbuilt && ORBS.find((o) => o.id === unbuilt)

  return (
    <div role="dialog" aria-modal="true" aria-label="The wizard's lair" className={`lair ${calm ? 'lair-calm' : ''}`} style={{ opacity: visible ? 1 : 0 }}>
      <GLBoundary fallback={<Still />}>
        <Suspense fallback={null}>
          <LairScene typing={typing} hovered={hovered} onHover={setHovered} onPick={pick} />
        </Suspense>
      </GLBoundary>

      {/* what the wizard is typing, on the glass */}
      <pre aria-hidden className="lair-code">
        {text}
        <span className="lair-caret" />
      </pre>

      {/* the monitor: bezel, scanlines, glare */}
      <div aria-hidden className="lair-glass" />

      <nav aria-label="Orbs" className="lair-orbs">
        {ORBS.map((o) => (
          <button
            key={o.id}
            type="button"
            style={{ '--orb': o.color } as React.CSSProperties}
            onMouseEnter={() => setHovered(o.id)}
            onMouseLeave={() => setHovered(null)}
            onFocus={() => setHovered(o.id)}
            onBlur={() => setHovered(null)}
            onClick={() => pick(o.id)}
            autoFocus={o.id === 'work'}
          >
            {o.label}
          </button>
        ))}
        <span className="lair-hint">
          <kbd>Esc</kbd> leaves
        </span>
      </nav>

      {world && (
        <div className="lair-world" role="status">
          <div className="max-w-md text-center">
            <p className="label" style={{ color: world.color }}>
              {world.label}
            </p>
            <p className="mt-3 text-2xl font-semibold tracking-tight">This world isn’t built yet.</p>
            <button type="button" autoFocus onClick={() => setUnbuilt(null)} className="btn btn-primary mt-8">
              Back to the lair
            </button>
          </div>
        </div>
      )}

      <div aria-hidden className="lair-fade" style={{ opacity: leaving ? 1 : 0 }} />
    </div>
  )
}
