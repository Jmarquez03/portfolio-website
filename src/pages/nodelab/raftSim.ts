/*
 * A browser port of the Raft node in github.com/Jmarquez03/raftkv (raft/raft.go), with the same
 * timeouts, vote rule, log repair and commit rule. The network is simulated: messages take LATENCY ms
 * and are lost if either end is dead or isolated when they arrive. LATENCY is slowed down so people can
 * watch messages move: raftkv's HTTP client gives up after 400 ms, so the real thing would fail on this network.
 */

export type Role = 'follower' | 'candidate' | 'leader'
export type Entry = { term: number; key: string; value: string }

export type RaftNode = {
  id: string
  up: boolean
  isolated: boolean
  // persisted: survives a kill
  term: number
  votedFor: string
  log: Entry[] // log[0] is a dummy entry, so the log is 1-indexed
  // volatile
  role: Role
  commit: number
  applied: number
  deadline: number
  nextHeartbeat: number
  votes: number
  next: Record<string, number>
  match: Record<string, number>
}

type Body =
  | { kind: 'vote'; term: number; lastIndex: number; lastTerm: number }
  | { kind: 'voteReply'; term: number; reqTerm: number; granted: boolean }
  | { kind: 'append'; term: number; prev: number; prevTerm: number; entries: Entry[]; commit: number }
  | { kind: 'appendReply'; term: number; reqTerm: number; ok: boolean; prev: number; count: number }

export type Message = { id: number; from: string; to: string; sent: number; due: number; body: Body }

export type Write = {
  id: number
  node: string
  key: string
  value: string
  index: number
  term: number
  deadline: number
  status: 'waiting' | 'acknowledged' | 'discarded' | 'timed out' | 'connection lost'
}

export type Sim = {
  now: number
  nodes: RaftNode[]
  messages: Message[]
  writes: Write[]
  events: { id: number; at: number; text: string }[]
  seq: number
  random: () => number
}

export const LATENCY = 220
const HEARTBEAT = 500
const WRITE_TIMEOUT = 3000
const MAJORITY = 2

const electionTimeout = (s: Sim) => 1500 + s.random() * 1500

export function createSim(random: () => number = Math.random): Sim {
  const s: Sim = { now: 0, nodes: [], messages: [], writes: [], events: [], seq: 0, random }
  s.nodes = ['n1', 'n2', 'n3'].map((id) => ({
    id, up: true, isolated: false,
    term: 0, votedFor: '', log: [{ term: 0, key: '', value: '' }],
    role: 'follower', commit: 0, applied: 0, deadline: electionTimeout(s),
    nextHeartbeat: 0, votes: 0, next: {}, match: {},
  }))
  return s
}

function note(s: Sim, text: string) {
  s.events = [{ id: ++s.seq, at: s.now, text }, ...s.events].slice(0, 40)
}

function send(s: Sim, from: string, to: string, body: Body) {
  s.messages.push({ id: ++s.seq, from, to, sent: s.now, due: s.now + LATENCY, body })
}

function stepDown(s: Sim, n: RaftNode, term: number) {
  if (n.role !== 'follower') note(s, `${n.id} saw term ${term} and stepped down`)
  n.term = term
  n.role = 'follower'
  n.votedFor = ''
}

function startElection(s: Sim, n: RaftNode) {
  n.term++
  n.role = 'candidate'
  n.votedFor = n.id
  n.votes = 1
  n.deadline = s.now + electionTimeout(s)
  note(s, `${n.id} heard nothing from a leader and started an election for term ${n.term}`)
  for (const p of s.nodes)
    if (p.id !== n.id) send(s, n.id, p.id, { kind: 'vote', term: n.term, lastIndex: n.log.length - 1, lastTerm: n.log[n.log.length - 1].term })
}

function heartbeat(s: Sim, n: RaftNode) {
  n.nextHeartbeat = s.now + HEARTBEAT
  for (const p of s.nodes) {
    if (p.id === n.id) continue
    const next = n.next[p.id]
    send(s, n.id, p.id, { kind: 'append', term: n.term, prev: next - 1, prevTerm: n.log[next - 1].term, entries: n.log.slice(next), commit: n.commit })
  }
}

function advanceCommit(s: Sim, n: RaftNode) {
  for (let i = n.log.length - 1; i > n.commit; i--) {
    // Figure 8: only entries from the current term are committed by counting replicas
    if (n.log[i].term !== n.term) break
    if (1 + Object.values(n.match).filter((m) => m >= i).length >= MAJORITY) {
      n.commit = i
      note(s, `${n.id} committed through index ${i}: a majority has it`)
      return
    }
  }
}

function receive(s: Sim, n: RaftNode, from: string, b: Body) {
  if (b.term > n.term) stepDown(s, n, b.term)
  switch (b.kind) {
    case 'vote': {
      const last = n.log[n.log.length - 1].term
      const upToDate = b.lastTerm > last || (b.lastTerm === last && b.lastIndex >= n.log.length - 1)
      const granted = b.term === n.term && (n.votedFor === '' || n.votedFor === from) && upToDate
      if (granted) {
        n.votedFor = from
        n.deadline = s.now + electionTimeout(s)
      }
      send(s, n.id, from, { kind: 'voteReply', term: n.term, reqTerm: b.term, granted })
      return
    }
    case 'voteReply': {
      if (n.role !== 'candidate' || n.term !== b.reqTerm || !b.granted) return
      if (++n.votes < MAJORITY) return
      n.role = 'leader'
      n.nextHeartbeat = s.now
      for (const p of s.nodes) {
        if (p.id === n.id) continue
        n.next[p.id] = n.log.length
        n.match[p.id] = 0
      }
      note(s, `${n.id} won the election and is leader for term ${n.term}`)
      return
    }
    case 'append': {
      if (b.term < n.term) return send(s, n.id, from, { kind: 'appendReply', term: n.term, reqTerm: b.term, ok: false, prev: b.prev, count: 0 })
      n.role = 'follower'
      n.deadline = s.now + electionTimeout(s)
      if (b.prev >= n.log.length || n.log[b.prev].term !== b.prevTerm)
        return send(s, n.id, from, { kind: 'appendReply', term: n.term, reqTerm: b.term, ok: false, prev: b.prev, count: 0 })
      for (let i = 0; i < b.entries.length; i++) {
        const index = b.prev + 1 + i
        if (index < n.log.length && n.log[index].term === b.entries[i].term) continue
        if (index < n.log.length) note(s, `${n.id} dropped its uncommitted entries from index ${index} and took the leader's`)
        n.log = [...n.log.slice(0, index), ...b.entries.slice(i)]
        break
      }
      n.commit = Math.max(n.commit, Math.min(b.commit, b.prev + b.entries.length))
      return send(s, n.id, from, { kind: 'appendReply', term: n.term, reqTerm: b.term, ok: true, prev: b.prev, count: b.entries.length })
    }
    case 'appendReply': {
      if (n.role !== 'leader' || n.term !== b.reqTerm) return
      if (b.ok) {
        const match = b.prev + b.count
        if (match > n.match[from]) {
          n.match[from] = match
          n.next[from] = match + 1
          advanceCommit(s, n)
        }
      } else {
        n.next[from] = Math.max(1, Math.min(n.next[from], b.prev))
        n.nextHeartbeat = s.now
      }
    }
  }
}

/** Advances the cluster by dt milliseconds. */
export function step(s: Sim, dt: number) {
  s.now += dt
  const due = s.messages.filter((m) => m.due <= s.now)
  s.messages = s.messages.filter((m) => m.due > s.now)
  for (const m of due) {
    const to = s.nodes.find((n) => n.id === m.to)!
    const from = s.nodes.find((n) => n.id === m.from)!
    if (to.up && !to.isolated && !from.isolated) receive(s, to, m.from, m.body)
  }
  for (const n of s.nodes) {
    if (!n.up) continue
    if (n.role === 'leader' && s.now >= n.nextHeartbeat) heartbeat(s, n)
    else if (n.role !== 'leader' && s.now >= n.deadline) startElection(s, n)
    while (n.applied < n.commit) {
      n.applied++
      for (const w of s.writes)
        if (w.status === 'waiting' && w.node === n.id && w.index === n.applied)
          w.status = w.term === n.log[n.applied].term ? 'acknowledged' : 'discarded'
    }
  }
  for (const w of s.writes) if (w.status === 'waiting' && s.now >= w.deadline) w.status = 'timed out'
}

export function write(s: Sim, id: string, key: string, value: string) {
  const n = s.nodes.find((x) => x.id === id)
  if (!n?.up || n.role !== 'leader') return
  n.log = [...n.log, { term: n.term, key, value }]
  n.nextHeartbeat = s.now
  s.writes = [{ id: ++s.seq, node: id, key, value, index: n.log.length - 1, term: n.term, deadline: s.now + WRITE_TIMEOUT, status: 'waiting' as const }, ...s.writes].slice(0, 6)
  note(s, `client sent PUT ${key}=${value} to ${id}`)
}

export function setUp(s: Sim, id: string, up: boolean) {
  const n = s.nodes.find((x) => x.id === id)!
  n.up = up
  if (up) {
    // term, vote and log come back from disk; everything else starts over
    Object.assign(n, { role: 'follower', commit: 0, applied: 0, votes: 0, next: {}, match: {}, deadline: s.now + electionTimeout(s) })
    note(s, `${id} restarted and reloaded term ${n.term} and ${n.log.length - 1} log entries from disk`)
  } else {
    for (const w of s.writes) if (w.status === 'waiting' && w.node === id) w.status = 'connection lost'
    note(s, `${id} was killed`)
  }
}

export function setIsolated(s: Sim, id: string, isolated: boolean) {
  s.nodes.find((x) => x.id === id)!.isolated = isolated
  note(s, isolated ? `${id} was cut off from the other nodes` : `${id} was reconnected`)
}
