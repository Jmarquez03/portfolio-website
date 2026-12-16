/* Self-check for the demo's Raft port. Run: node src/pages/nodelab/raftSim.check.ts */
import { createSim, setIsolated, setUp, step, write, type Sim } from './raftSim.ts'

function run(s: Sim, ms: number) {
  for (let t = 0; t < ms; t += 20) step(s, 20)
}
function check(ok: boolean, what: string) {
  if (!ok) throw new Error(`FAILED: ${what}`)
}
const leader = (s: Sim) => s.nodes.filter((n) => n.up && !n.isolated && n.role === 'leader').sort((a, b) => b.term - a.term)[0]

for (let seed = 1; seed <= 200; seed++) {
  let x = seed
  const s = createSim(() => (x = (x * 48271) % 2147483647) / 2147483647)
  run(s, 30000)
  const first = leader(s)
  check(!!first, 'elects a leader')

  write(s, first.id, 'a', '1')
  run(s, 3000)
  check(s.writes[0].status === 'acknowledged', 'acknowledges a replicated write')

  setUp(s, first.id, false)
  run(s, 30000)
  const second = leader(s)
  check(!!second && second.id !== first.id, 'fails over')
  check(second.log.some((e) => e.key === 'a'), 'keeps the acknowledged write')

  setUp(s, first.id, true)
  run(s, 10000)
  const third = leader(s)
  setIsolated(s, third.id, true)
  write(s, third.id, 'lost', 'x')
  run(s, 30000)
  check(s.writes[0].status === 'timed out', 'never acknowledges a minority write')

  const majority = leader(s)
  write(s, majority.id, 'b', '2')
  run(s, 3000)
  check(s.writes[0].status === 'acknowledged', 'majority side keeps serving')

  setIsolated(s, third.id, false)
  run(s, 30000)
  write(s, leader(s).id, 'c', '3')
  run(s, 10000)
  const logs = s.nodes.map((n) => JSON.stringify(n.log))
  check(new Set(logs).size === 1, 'logs converge after healing')
  check(!logs[0].includes('lost'), 'the minority write is discarded')
}
console.log('raftSim: ok')
