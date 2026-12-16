import { useEffect } from 'react'
import CodeBlock from '../components/CodeBlock'
import TransitionLink from '../components/TransitionLink'
import { profile } from '../data'
import RaftDemo from './nodelab/RaftDemo'

const REPO = 'https://github.com/Jmarquez03/nodelab'
const RAFTKV = 'https://github.com/Jmarquez03/raftkv'

const experiments = [
  { title: 'Replicate a write', body: 'Wait for a leader and press Write on it. The entry is dashed until a second node has it, then it commits and the client gets its answer.' },
  { title: 'Kill the leader', body: 'The other two stop hearing heartbeats, time out and elect one of themselves in a higher term. Every acknowledged write is still there.' },
  { title: 'Bring it back', body: 'Restart the dead node. It reloads its term, vote and log from disk, rejoins as a follower and catches up from the new leader.' },
  { title: 'Split the brain', body: 'Cut off the leader, wait for the other two to elect a new one, then write to the old leader. It can’t reach a majority, so the client never gets a success.' },
  { title: 'Heal it', body: 'Reconnect the old leader and write to the new one. The old leader sees the higher term, steps down and throws away the entry it could never commit.' },
]

const features = [
  { title: 'Real nodes', body: 'Every node is a real process or Docker container talking over real sockets. Nothing is a discrete-event simulation.' },
  { title: 'A proxy on every edge', body: 'Messages between nodes pass through nodelab, so you can watch the traffic and break it without touching your code.' },
  { title: 'More than one machine', body: 'Other computers on your network join with one command. Place nodes on them, unplug one and watch the system fail over.' },
  { title: 'An AI can drive it', body: 'The server is also an MCP server. An agent can build a lab, run load, inject a fault and read the logs to find out what broke.' },
]

const faults = [
  ['Kill', 'node', 'A crash. The process or container dies with no warning.'],
  ['Stop', 'node', 'SIGTERM, or Ctrl+Break for a process, so it can finish requests in flight. Killed after 10 s.'],
  ['Pause', 'node', 'Frozen. Callers hang instead of failing fast.'],
  ['Latency and jitter', 'edge', 'Delays messages, by a fixed or a varying amount.'],
  ['Drop', 'edge', 'Loses a percentage of messages.'],
  ['Bandwidth cap', 'edge', 'Limits how fast bytes get through.'],
  ['Partition', 'edge', 'Cuts the link.'],
  ['Unplug', 'machine', 'An agent silent for 3 s is marked lost along with its nodes. They start again when it returns.'],
]

const roles = [
  ['client', 'Sends requests to the nodes it connects to.'],
  ['load', 'Virtual users with ramp, spike and wave patterns.'],
  ['lb', 'A load balancer that routes around nodes that stop answering.'],
  ['web', 'A web server. Fails with 503 while any node it depends on is down.'],
  ['postgres', 'PostgreSQL with a data volume. Needs Docker.'],
  ['redis', 'Redis with a data volume. Needs Docker.'],
  ['your own', 'Any command or Docker image.'],
]

const env = [
  ['NODELAB_NODE_ID', 'This node’s ID.'],
  ['NODELAB_PORT', 'The port it should serve on.'],
  ['NODELAB_LISTEN', 'The address to bind.'],
  ['NODELAB_PEERS', 'The nodes it connects to, as proxy addresses.'],
  ['NODELAB_AGENT', 'Base URL for live membership: GET $NODELAB_AGENT/peers.'],
]

const api = [
  ['GET /api/state', 'Nodes, edges, hosts and whether the lab is running'],
  ['POST /api/start · /api/stop', 'Start or stop the lab'],
  ['POST /api/nodes', 'Add a node'],
  ['PUT · DELETE /api/nodes/{id}', 'Edit or remove a node'],
  ['POST /api/nodes/{id}/kill', 'Also restart, stop, pause and resume'],
  ['GET /api/nodes/{id}/logs', 'A node’s output'],
  ['POST /api/edges', 'Connect two nodes'],
  ['PUT /api/edges/{id}/faults', 'Set latency, drops, bandwidth or a partition'],
  ['POST /api/groups/{prefix}/scale', 'Scale web1, web2, … up or down'],
  ['GET /api/events', 'Live updates as Server-Sent Events'],
]

const YAML = `description: A client sends requests through a load balancer to three web servers.
nodes:
  - {id: client, role: client, x: 120, y: 260}
  - {id: lb, role: lb, x: 360, y: 260}
  - {id: web1, role: web, x: 620, y: 120}
  - {id: web2, role: web, x: 620, y: 260}
  - {id: web3, role: web, x: 620, y: 400}
edges:
  - {from: client, to: lb}
  - {from: lb, to: web1}
  - {from: lb, to: web2}
  - {from: lb, to: web3}`

const BUILD = `git clone ${REPO}
cd nodelab
npm --prefix web install
npm --prefix web run build
go build -o nodelab.exe .
.\\nodelab.exe server`

const RUN_RAFT = `git clone ${RAFTKV}
cd raftkv
go build -o raftkv.exe .
powershell -ExecutionPolicy Bypass -File .\\cluster.ps1
Invoke-RestMethod -Method Post -Uri http://127.0.0.1:7070/api/start`

const sections = [
  { id: 'install', label: 'Install' },
  { id: 'first-lab', label: 'Your first lab' },
  { id: 'faults', label: 'Faults' },
  { id: 'roles', label: 'Node roles' },
  { id: 'lab-files', label: 'Lab files' },
  { id: 'own-code', label: 'Run your own code' },
  { id: 'raftkv', label: 'Run raftkv on it' },
  { id: 'machines', label: 'More machines' },
  { id: 'mcp', label: 'Use it from an AI' },
  { id: 'api', label: 'HTTP API' },
]

const h2 = 'text-2xl font-semibold tracking-tight md:text-3xl'
const p = 'leading-relaxed text-muted'
const code = 'font-mono text-sm text-ink'

function Doc({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="space-y-4 border-t border-line pt-10 first:border-t-0 first:pt-0">
      <h3 id={`${id}-title`} className="text-xl font-semibold tracking-tight">
        {sections.find((s) => s.id === id)!.label}
      </h3>
      {children}
    </section>
  )
}

function Rows({ rows }: { rows: string[][] }) {
  return (
    <dl className="divide-y divide-line border-y border-line">
      {rows.map(([name, ...rest]) => (
        <div key={name} className="grid gap-1 py-3 md:grid-cols-[16rem_minmax(0,1fr)] md:gap-6">
          <dt translate="no" className="min-w-0 break-words font-mono text-[0.8125rem] leading-relaxed text-ink">
            {name}
          </dt>
          <dd className={p}>{rest.join(' · ')}</dd>
        </div>
      ))}
    </dl>
  )
}

export default function Nodelab() {
  useEffect(() => {
    document.title = `nodelab: break real distributed systems locally | ${profile.name}`
    return () => {
      document.title = `${profile.name} | Software Engineer`
    }
  }, [])

  return (
    <article className="theme-nodelab pb-24 pt-28 md:pt-36">
      <div className="wrap">
        <TransitionLink to="/#projects" className="link-draw label inline-flex min-h-11 items-center hover:text-ink">
          ← All projects
        </TransitionLink>

        <header className="mt-8 border-b border-line pb-14">
          <p className="label enter enter-1">Open source · Apache-2.0 · Windows beta</p>
          <h1 translate="no" className="enter enter-2 mt-4 text-5xl font-semibold leading-[1.02] tracking-[-0.035em] md:text-7xl">
            <span className="inline-block" style={{ viewTransitionName: 'vt-title-nodelab' }}>
              nodelab
            </span>
          </h1>
          <p className="enter enter-3 mt-6 max-w-2xl text-lg leading-relaxed text-ink/85">
            Distributed systems fail, so I built a lab to break them on purpose. Run real nodes on your machine, watch the
            traffic between them, then kill one, slow a link down or split the network and see what your code does.
          </p>
          <div className="enter enter-4 mt-8 flex flex-wrap gap-3">
            <a href="#demo" className="btn btn-primary">
              Break a cluster
            </a>
            <a href="#docs" className="btn btn-ghost">
              Read the docs
            </a>
            <a href={REPO} target="_blank" rel="noreferrer" className="btn btn-ghost">
              View on GitHub
            </a>
          </div>
        </header>

        <section id="demo" className="border-b border-line py-16 md:py-24" aria-labelledby="demo-title">
          <h2 id="demo-title" className={h2}>
            Try to lose a write
          </h2>
          <p className="mt-3 max-w-2xl text-muted">
            I wrote{' '}
            <a href={RAFTKV} target="_blank" rel="noreferrer" className="text-ink underline underline-offset-4 hover:text-accent">
              raftkv
            </a>
            , a replicated key-value store, from scratch in Go and test it on nodelab. This is its Raft logic ported to your
            browser, with the same timeouts and commit rules and a simulated network.
          </p>
          <div className="mt-8">
            <RaftDemo />
          </div>
          <ol className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-5">
            {experiments.map((e, i) => (
              <li key={e.title}>
                <p className="num font-mono text-xs text-accent">{String(i + 1).padStart(2, '0')}</p>
                <h3 className="mt-2 font-semibold tracking-tight">{e.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{e.body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="border-b border-line py-14" aria-labelledby="what-title">
          <h2 id="what-title" className={h2}>
            What nodelab does
          </h2>
          <ul className="mt-8 grid gap-5 md:grid-cols-2">
            {features.map((f) => (
              <li key={f.title} className="card p-6">
                <h3 className="text-xl font-semibold tracking-tight">{f.title}</h3>
                <p className={`mt-3 ${p}`}>{f.body}</p>
              </li>
            ))}
          </ul>
        </section>

        <section id="docs" className="grid grid-cols-1 gap-10 py-16 md:py-24 lg:grid-cols-12" aria-labelledby="docs-title">
          <div className="lg:col-span-3">
            <div className="lg:sticky lg:top-24">
              <h2 id="docs-title" className={h2}>
                Docs
              </h2>
              <nav aria-label="Docs sections" className="mt-5">
                <ul className="grid grid-cols-2 gap-x-4 lg:grid-cols-1">
                  {sections.map((s) => (
                    <li key={s.id}>
                      <TransitionLink to={`/nodelab#${s.id}`} className="flex min-h-11 items-center text-sm text-muted transition-colors hover:text-accent">
                        {s.label}
                      </TransitionLink>
                    </li>
                  ))}
                </ul>
              </nav>
            </div>
          </div>

          <div className="min-w-0 space-y-10 lg:col-span-9">
            <Doc id="install">
              <p className={p}>
                Download <code className={code}>nodelab.exe</code> from{' '}
                <a href={`${REPO}/releases`} target="_blank" rel="noreferrer" className="text-ink underline underline-offset-4 hover:text-accent">
                  Releases
                </a>{' '}
                and double-click it. A setup wizard checks for Docker, offers to install it or to run nodes as plain processes,
                and loads a starter lab.
              </p>
              <p className={p}>To build it yourself instead, you need Go 1.27+ and Node 22+:</p>
              <CodeBlock title="PowerShell" code={BUILD} />
            </Doc>

            <Doc id="first-lab">
              <ol className={`list-decimal space-y-2 pl-5 ${p}`}>
                <li>
                  Open <code className={code}>http://127.0.0.1:7070</code>. The <code className={code}>web-tier</code> template is
                  already loaded: a client, a load balancer and three web servers.
                </li>
                <li>Press Start and watch requests move along the edges.</li>
                <li>Click a web server and press Kill. The load balancer sends its traffic to the other two.</li>
                <li>Click an edge and add latency, drop messages or partition it.</li>
              </ol>
              <p className={p}>
                With nothing selected, the side panel loads the other templates: <code className={code}>load-test</code>,{' '}
                <code className={code}>flaky-network</code> and <code className={code}>databases</code>.
              </p>
            </Doc>

            <Doc id="faults">
              <Rows rows={faults} />
              <p className={p}>Stop and Pause currently work for nodes on the machine running the server.</p>
            </Doc>

            <Doc id="roles">
              <Rows rows={roles} />
            </Doc>

            <Doc id="lab-files">
              <p className={p}>
                A lab is a <code className={code}>*.nodelab.yaml</code> file, so you can keep it in git next to the code it tests.
                This is the starter lab:
              </p>
              <CodeBlock title="web-tier.nodelab.yaml" code={YAML} />
              <CodeBlock title="Open it" code=".\nodelab.exe server web-tier.nodelab.yaml" />
            </Doc>

            <Doc id="own-code">
              <p className={p}>Give a node your command or image. nodelab tells it who it is and who to talk to through environment variables:</p>
              <Rows rows={env} />
              <p className={p}>
                Call your peers at the addresses in <code className={code}>NODELAB_PEERS</code> and your traffic goes through the
                proxies, so every fault above applies to it.
              </p>
            </Doc>

            <Doc id="raftkv">
              <p className={p}>
                This is the real version of the demo at the top of the page: three raftkv processes and all six edges between
                them. With <code className={code}>nodelab server</code> running and the lab stopped:
              </p>
              <CodeBlock title="PowerShell" code={RUN_RAFT} />
              <p className={p}>
                Then run <code className={code}>demo.ps1</code> from the same folder. It writes 200 keys while you kill leaders in the
                UI, and reads every acknowledged key back at the end.
              </p>
            </Doc>

            <Doc id="machines">
              <p className={p}>
                The server prints a join command. Run it on another Windows machine on the same network, with the same{' '}
                <code className={code}>nodelab.exe</code>:
              </p>
              <CodeBlock title="On the other machine" code="nodelab agent --join <server-ip>:7071 --token <token>" />
              <p className={p}>
                The connection is TLS, and the token pins the server’s certificate. Once a machine has joined, pick it under
                “Runs on” in any node’s panel. Proxies stay on the server, so faults still apply in one place.
              </p>
            </Doc>

            <Doc id="mcp">
              <p className={p}>With the server running, connect Claude Code over HTTP:</p>
              <CodeBlock title="PowerShell" code="claude mcp add --transport http nodelab http://127.0.0.1:7070/mcp" />
              <p className={p}>
                Clients that only speak stdio can run <code className={code}>nodelab mcp</code>. The tools cover building a
                topology, starting and stopping it, injecting faults, generating load, and reading metrics, messages and logs.
              </p>
            </Doc>

            <Doc id="api">
              <p className={p}>
                The UI is a client of a local HTTP API on <code className={code}>127.0.0.1:7070</code>, which you can script against.
              </p>
              <Rows rows={api} />
            </Doc>
          </div>
        </section>

        <div className="card flex flex-col items-start gap-5 p-6 md:flex-row md:items-center md:justify-between md:p-8">
          <p className="text-2xl font-semibold tracking-tight">Broke something you weren’t supposed to?</p>
          <a href={`${REPO}/issues`} target="_blank" rel="noreferrer" className="btn btn-ghost">
            Open an issue
          </a>
        </div>
      </div>
    </article>
  )
}
