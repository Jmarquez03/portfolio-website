import { useEffect } from 'react'
import CodeBlock from '../components/CodeBlock'
import TransitionLink from '../components/TransitionLink'
import { profile } from '../data'
import RaftDemo from './nodelab/RaftDemo'

const REPO = 'https://github.com/Jmarquez03/nodelab'
const RAFTKV = 'https://github.com/Jmarquez03/raftkv'
const IMG = '/images/nodelab'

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
  { title: 'More than one machine', body: 'Other Windows computers on your network join with one command. Place nodes on them, unplug one and watch the system fail over.' },
  { title: 'An AI can drive it', body: 'The server is also an MCP server. An agent can build a lab, run load, inject a fault and read the logs to find out what broke.' },
]

const faults = [
  ['Kill', 'node', 'A crash. The process or container is killed with no warning.'],
  ['Stop', 'node', 'A graceful shutdown: docker stop for a container, Ctrl+Break for a process. Killed if it hasn’t exited after 10 s.'],
  ['Pause', 'node', 'docker pause, or the process is suspended. Its connections stay open, so callers hang until their own timeout instead of failing fast.'],
  ['Latency and jitter', 'edge', 'Up to 60 s, plus or minus a random amount up to the jitter. An HTTP edge delays each request once; an edge into a database delays each chunk sent to it.'],
  ['Drop', 'edge', 'A percentage of HTTP requests get their connection closed with no response. Into a database, that share of new connections is refused.'],
  ['Bandwidth cap', 'edge', 'KB/s. Applies to responses on HTTP edges and to both directions on database edges, and changes take effect mid-stream.'],
  ['Partition', 'edge', 'Every request on the edge fails at once. Into a database, open connections are cut and new ones refused.'],
  ['Unplug', 'machine', 'An agent silent for 3 s is marked lost along with its nodes, and calls to them fail like calls to a dead node. They start again when it reconnects.'],
]

const roles = [
  ['client', 'GET /work to its peers in turn, RATE times a second (default 5).'],
  ['load', 'Virtual users (USERS, default 10) that each wait THINK_MS between requests. PATTERN is constant, ramp, spike or wave over PERIOD_S seconds, and PATHS sets the request mix, like /work=3,/slow=1. The node’s panel has a form for these.'],
  ['lb', 'Round-robins each request across its peers. On a connection error or a 5xx it tries the next one, and answers 503 if none work.'],
  ['web', '/work takes 20 to 50 ms and /slow 200 to 400 ms. Its peers are dependencies: it checks each one every second and answers 503 while one doesn’t respond.'],
  ['postgres', 'postgres:17-alpine on port 5432, password nodelab, with a data volume. Docker only.'],
  ['redis', 'redis:7-alpine with append-only persistence and a data volume. Docker only.'],
  ['your own', 'No role: a command to run as a process, or an image and arguments for Docker. See Run your own code.'],
]

const env = [
  ['NODELAB_NODE_ID', 'This node’s ID, like web1.'],
  ['NODELAB_PORT', 'The port to serve on: a free port for a process, 8080 in a container.'],
  ['NODELAB_LISTEN', 'The address to bind: 127.0.0.1:<port> for a process, 0.0.0.0:8080 in a container.'],
  ['NODELAB_PEERS', 'One id=host:port pair per outgoing edge, comma separated. Each address is that edge’s proxy, not the peer itself.'],
  ['NODELAB_AGENT', 'A base URL. GET $NODELAB_AGENT/api/peers?node=<id> returns the current peers as JSON, so a node can follow a group as it scales. The built-in roles check it every 2 s.'],
]

const api = [
  ['GET /api/state', 'Nodes, edges, hosts and whether the lab is running'],
  ['GET /api/events', 'Live updates as Server-Sent Events'],
  ['POST /api/start · /api/stop', 'Start or stop the lab'],
  ['GET · PUT /api/topology', 'The lab as YAML, or replace it with the YAML in the body (this stops the lab first)'],
  ['GET /api/templates · POST /api/templates/{name}', 'List the templates, or load one'],
  ['POST /api/nodes', 'Add a node, with the same fields as a lab file'],
  ['PUT · DELETE /api/nodes/{id}', 'Edit a node (a running one restarts), or remove it. Add ?volume=delete to remove its data too'],
  ['POST /api/nodes/{id}/kill', 'Also restart, stop, pause and resume'],
  ['GET /api/nodes/{id}/logs · /stats', 'Its output, and CPU and memory for a Docker node'],
  ['POST /api/nodes/{id}/exec', 'Run a command in a Docker node: {"command": "..."}'],
  ['POST /api/nodes/{id}/host · /move', 'Run it on another machine, or move it on the canvas'],
  ['POST /api/edges · DELETE /api/edges/{id}', 'Connect two nodes with {"from", "to"}, or remove the edge. Edge IDs are from__to'],
  ['PUT /api/edges/{id}/faults', 'latencyMs, jitterMs, dropPct, bandwidthKBps and partitioned'],
  ['POST /api/groups/{prefix}/scale', '{"count": 5} grows or shrinks web1, web2, … New members copy the first one and its edges, without faults'],
  ['GET /api/hosts · /api/join', 'The joined machines, and the command that joins another'],
  ['GET /api/peers?node={id}', 'A node’s current peers, as NODELAB_AGENT serves them'],
  ['/mcp', 'The MCP server, over streamable HTTP'],
]

const limits = [
  'Windows only. Releases are a Windows build and CI runs on Windows; I haven’t tried other systems.',
  'nodelab.exe isn’t code-signed, so SmartScreen warns about it.',
  'Edges are one-way. Partitioning a → b doesn’t touch b → a, so cutting a node off means faulting each of its edges.',
  'A partition fails requests immediately instead of silently losing packets, which keeps the UI responsive. To see callers hang, pause a node.',
  'Stop, pause, the terminal and CPU and memory readings work only for nodes on the machine running the server.',
  'The API and UI have no login. They listen only on 127.0.0.1, but proxies that remote nodes call listen on your LAN address, and anyone on the network can call through them.',
  'Edges into databases show connections and bytes, not queries.',
  'The PostgreSQL password is fixed (nodelab), and process nodes have no CPU or memory limits.',
  'In the UI, a command’s arguments are split on spaces. Use a lab file for an argument that contains one.',
  'A node’s data volume stays on the machine it ran on when you move the node.',
]

const trouble = [
  ['Windows protected your PC', 'SmartScreen shows this because the exe is unsigned. Click More info, then Run anyway.'],
  ['A Windows Firewall prompt', 'nodelab listens on port 7071 so other machines can join. Allow private networks if you’ll add a machine; otherwise cancel, and everything on this machine still works.'],
  ['Docker isn’t running', 'The setup wizard says so. Open Docker Desktop, wait until it’s running, then press Check again. Without Docker, nodes run as processes and the database templates are unavailable.'],
  ['Port 7070 is already in use', 'If it’s another nodelab, double-clicking just opens that one in your browser. Otherwise nodelab exits with the error, and so does nodelab server; close whatever holds the port.'],
  ['A node goes straight to exited', 'Open it and read its Logs. For your own code, check that it binds NODELAB_LISTEN.'],
  ['raftkv never elects a leader', 'Its calls time out after 400 ms. Keep latency plus jitter on its edges well under that.'],
  ['Another machine can’t join', 'The server needs the firewall rule from step 3 of the wizard, and both machines need to be on the same private network.'],
]

const YAML = `description: A client sends requests through a load balancer to three web servers. Kill one and watch traffic reroute.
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
# empty the lab (this replaces whatever is loaded; save it first if you need it)
Invoke-RestMethod -Method Put -Uri http://127.0.0.1:7070/api/topology -Body "nodes: []"
powershell -ExecutionPolicy Bypass -File .\\cluster.ps1
Invoke-RestMethod -Method Post -Uri http://127.0.0.1:7070/api/start
powershell -ExecutionPolicy Bypass -File .\\demo.ps1`

const FLOW = `client ─► proxy ─► lb ─► proxy ─► web1
                      ├─► proxy ─► web2
                      └─► proxy ─► web3

lb gets NODELAB_PEERS=
  web1=127.0.0.1:52011,
  web2=127.0.0.1:52012,
  web3=127.0.0.1:52013
Each address is a proxy. The proxy looks
up where its target runs right now.`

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
  { id: 'limits', label: 'Known limitations' },
  { id: 'trouble', label: 'Troubleshooting' },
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

function Shot({ src, alt, w, h, caption, narrow }: { src: string; alt: string; w: number; h: number; caption?: string; narrow?: boolean }) {
  return (
    <figure className={narrow ? "max-w-md space-y-2" : "space-y-2"}>
      <img src={`${IMG}/${src}`} alt={alt} width={w} height={h} loading="lazy" decoding="async" className="h-auto w-full rounded-lg border border-line-strong" />
      {caption && <figcaption className="text-sm text-muted">{caption}</figcaption>}
    </figure>
  )
}

const OWN = `nodes:
  - {id: n1, runtime: process, command: ['C:\\code\\myservice\\server.exe']}
  - {id: n2, runtime: docker, image: myservice:latest, env: {LOG_LEVEL: debug}}
edges:
  - {from: n1, to: n2}
  - {from: n2, to: n1}`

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
          <div className="enter enter-4 mt-12">
            <Shot
              src="lab-faults.webp"
              w={1440}
              h={900}
              alt="nodelab running the web-tier lab. The edge from lb to web1 has 200 ms of added latency, the edge to web2 is partitioned and dashed red, and web3 has been killed. The side panel lists each message on the partitioned edge as dropped."
            />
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
            browser, with the same election and heartbeat timeouts, vote rule and commit rule. The network is simulated and
            slowed to 220 ms per message so you can watch it. The real raftkv gives up on a call after 400 ms.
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

        <section className="border-b border-line py-14" aria-labelledby="real-title">
          <h2 id="real-title" className={h2}>
            The real thing
          </h2>
          <p className={`mt-3 max-w-2xl ${p}`}>
            Three raftkv processes in nodelab, with a script writing a key every 100 ms. Four seconds in I kill the leader,
            n2. In this run n1 won the election for term 2 1.85 s later, and the first write after the kill was acknowledged
            after 1.98 s. The script got 94 acknowledgements and read all 94 keys back from the new leader.
          </p>
          <figure className="mt-8 space-y-2">
            <video
              src={`${IMG}/raftkv-leader-kill.mp4`}
              poster={`${IMG}/raftkv-leader-kill.jpg`}
              width={1280}
              height={800}
              controls
              muted
              playsInline
              preload="metadata"
              className="h-auto w-full rounded-lg border border-line-strong"
              aria-label="raftkv in nodelab: n2 is killed, its incoming edges turn red, and n1 becomes leader"
            />
            <figcaption className="text-sm text-muted">Screen capture, about 7 frames a second, no sound. 14 s.</figcaption>
          </figure>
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
          <figure className="mt-10 space-y-2">
            <video
              src={`${IMG}/nodelab-launch.mp4`}
              poster={`${IMG}/nodelab-launch.jpg`}
              width={1920}
              height={1080}
              controls
              playsInline
              preload="none"
              className="h-auto w-full rounded-lg border border-line-strong"
              aria-label="20-second launch video: pressing Start, adding latency, partitioning an edge and killing a node in nodelab"
            />
            <figcaption className="text-sm text-muted">
              The 20-second launch video. Music: “Happy Beats / Business Moves Vol. 1” by Sascha Ende,{' '}
              <a href="https://ende.app" target="_blank" rel="noreferrer" className="underline underline-offset-4 hover:text-accent">
                ende.app
              </a>{' '}
              (
              <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer" className="underline underline-offset-4 hover:text-accent">
                CC BY 4.0
              </a>
              ).
            </figcaption>
          </figure>
        </section>

        <section className="border-b border-line py-14" aria-labelledby="how-title">
          <h2 id="how-title" className={h2}>
            How it works
          </h2>
          <div className="mt-6 grid gap-10 lg:grid-cols-12">
            <div className={`space-y-4 lg:col-span-5 ${p}`}>
              <p>
                nodelab is one Go binary with the React UI built into it. It serves the UI, an HTTP API and an MCP server on
                127.0.0.1:7070, starts each node as a process or a <code className={code}>docker run</code>, and restarts or
                stops them when you ask.
              </p>
              <p>
                Every edge gets its own proxy on a free port. A node never learns its peers’ real addresses:{' '}
                <code className={code}>NODELAB_PEERS</code> points at the proxies, and each proxy looks up where its target is
                running at the moment it forwards. That’s where faults are applied and where the message log comes from, and
                it’s why a restarted node on a new port is still reachable without telling its callers.
              </p>
              <p>
                Other machines run <code className={code}>nodelab agent</code>, which starts the nodes the server assigns to it
                and reports back every second. The proxies stay on the server, so a fault set in the UI applies the same way
                whichever machine a node runs on.
              </p>
            </div>
            <div className="min-w-0 lg:col-span-7">
              <CodeBlock title="The web-tier lab" code={FLOW} />
            </div>
          </div>
          <h3 className="mt-12 text-xl font-semibold tracking-tight">Problems I had to solve</h3>
          <ul className="mt-6 grid gap-5 md:grid-cols-3">
            <li className="card p-6">
              <h4 className="font-semibold tracking-tight">Databases don’t speak HTTP</h4>
              <p className={`mt-3 text-sm ${p}`}>
                The HTTP proxy can log each request and fail it on its own. PostgreSQL and Redis use binary protocols over
                long-lived connections, so edges into them use a raw TCP proxy instead. Faults had to mean something there:
                latency delays each chunk sent to the database, a drop refuses a new connection, and a partition cuts every
                open one.
              </p>
            </li>
            <li className="card p-6">
              <h4 className="font-semibold tracking-tight">Checking a dependency without knowing what it is</h4>
              <p className={`mt-3 text-sm ${p}`}>
                The web role answers 503 while a dependency is down, but a dependency could be PostgreSQL, Redis or another
                web server. It first sends PostgreSQL’s SSLRequest, which PostgreSQL answers with one byte. If nothing comes
                back it sends PING on a fresh connection, because Redis stops answering a connection that has sent those binary
                bytes. Redis replies +PONG and an HTTP server replies 400. Either counts as up.
              </p>
            </li>
            <li className="card p-6">
              <h4 className="font-semibold tracking-tight">A graceful stop on Windows</h4>
              <p className={`mt-3 text-sm ${p}`}>
                Windows has no SIGTERM to send a process. nodelab starts each process node in its own process group and sends
                it Ctrl+Break, which Go programs see as an interrupt, so only that node gets it. Containers get docker stop. The
                client and load roles also exit on SIGTERM themselves, because as PID 1 in a container the signal is
                otherwise ignored and every stop would wait the full 10 s.
              </p>
            </li>
          </ul>
          <p className={`mt-8 max-w-2xl ${p}`}>
            CI runs <code className={code}>go test -race ./...</code> on Windows for every pull request and every push to main: 20 tests across 7 packages.
            raftkv has 5 more, which run three-node clusters in-process, kill and partition them, and take about 7 s.
          </p>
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
                Download <code className={code}>nodelab.exe</code> (11.9 MB) from{' '}
                <a href={`${REPO}/releases`} target="_blank" rel="noreferrer" className="text-ink underline underline-offset-4 hover:text-accent">
                  Releases
                </a>{' '}
                and double-click it. It opens the UI in your browser, and closing its window stops nodelab and every node it
                started. You don’t need to install anything else to run nodes as processes.
              </p>
              <p className={p}>The first time, a setup wizard opens with four steps:</p>
              <ol className={`list-decimal space-y-2 pl-5 ${p}`}>
                <li>
                  Docker. If it’s missing, the wizard can install Docker Desktop with winget (Windows asks for admin, and you may
                  need to restart). If Docker is running, it downloads nodelab’s workload image, about 15 MB.
                </li>
                <li>Run nodes as Docker containers or as processes. Processes need no Docker but can’t run databases, limits or a terminal.</li>
                <li>
                  Other machines, optional. Adds a Windows Firewall rule so other PCs on your private network can join. Windows
                  asks for admin.
                </li>
                <li>Pick a starter lab, then press Finish.</li>
              </ol>
              <p className={p}>
                Not now skips it, and Setup in the header opens it again. Your choices are saved in{' '}
                <code className={code}>%APPDATA%\nodelab</code>.
              </p>
              <Shot
                src="setup-wizard.webp"
                w={1440}
                h={900}
                alt="The Set up nodelab dialog: Docker is ready, Processes on this machine is selected, the firewall already allows other machines, and web-tier is picked as the starter lab."
              />
              <p className={p}>
                The screenshots on this page show the current main branch. The v0.1.0-beta.1 release has an older toolbar with
                one button per role instead of the Add node menu, and no Del or Ctrl+Z.
              </p>
              <p className={p}>To build it yourself instead, you need Go 1.27+ and Node 22+:</p>
              <CodeBlock title="PowerShell" code={BUILD} />
            </Doc>

            <Doc id="first-lab">
              <ol className={`list-decimal space-y-2 pl-5 ${p}`}>
                <li>
                  The UI opens at <code className={code}>http://127.0.0.1:7070</code> with the{' '}
                  <code className={code}>web-tier</code> lab loaded: a client, a load balancer and three web servers.
                </li>
                <li>
                  Press Start. Dots move along the edges: green for a message that succeeded, hollow red for one that failed or
                  was dropped.
                </li>
                <li>Click web3 and press Kill. The load balancer retries on web1 and web2, so the client keeps getting answers.</li>
                <li>
                  Click the edge from lb to web1 and set added latency, jitter, dropped messages or a bandwidth cap, or tick
                  Partitioned. The panel lists every message on that edge.
                </li>
                <li>
                  Use Add node to add another client, load generator, load balancer or web server, or PostgreSQL or Redis if you
                  have Docker. Press Connect, then click the caller and then the target, to add an edge.
                </li>
                <li>Select a node or edge and press Del to delete it. Ctrl+Z brings it back.</li>
              </ol>
              <Shot
                src="lab-running.webp"
                w={1440}
                h={900}
                alt="The web-tier lab running: client, lb and web1 to web3 with green message dots on every edge. With nothing selected, the side panel shows a legend, Save and Open for lab files, and the four templates."
              />
              <Shot
                narrow
                src="add-node-menu.webp"
                w={1440}
                h={920}
                alt="The Add node menu, listing workloads as processes (client, load, lb, web) and databases in Docker (postgres, redis)."
              />
              <p className={p}>
                With nothing selected, the side panel loads the other templates: <code className={code}>flaky-network</code>,
                and, with Docker, <code className={code}>load-test</code> and <code className={code}>databases</code>.
              </p>
            </Doc>

            <Doc id="faults">
              <Rows rows={faults} />
              <p className={p}>
                Edge faults apply in the direction of the edge only. Stop and Pause currently work for nodes on the machine
                running the server.
              </p>
            </Doc>

            <Doc id="roles">
              <Rows rows={roles} />
              <p className={p}>
                A node’s panel shows its traffic in and out, latency percentiles, logs and settings. For a Docker node it also
                shows CPU and memory and has a terminal. Nodes named with a shared prefix and a number, like web1 to web3, can
                be scaled from the panel; new members copy the first one and its edges.
              </p>
              <Shot
                src="node-panel.webp"
                w={1440}
                h={900}
                alt="web1 selected: its panel has Kill, Stop, Pause, Restart and Delete node, a Scale field for web*, traffic in at 3.8 requests a second with 235 ms p50 latency, its logs and its settings."
              />
            </Doc>

            <Doc id="lab-files">
              <p className={p}>
                A lab is a <code className={code}>*.nodelab.yaml</code> file, so you can keep it in git next to the code it tests.
                Save and Open in the side panel write and read one. This is the starter lab:
              </p>
              <CodeBlock title="web-tier.nodelab.yaml" code={YAML} />
              <p className={p}>
                Nodes take <code className={code}>id</code>, <code className={code}>role</code>,{' '}
                <code className={code}>command</code>, <code className={code}>image</code>, <code className={code}>runtime</code>,{' '}
                <code className={code}>host</code>, <code className={code}>env</code>, <code className={code}>volume</code>,{' '}
                <code className={code}>cpus</code>, <code className={code}>memoryMb</code>, <code className={code}>x</code> and{' '}
                <code className={code}>y</code>. Edges take <code className={code}>from</code> and <code className={code}>to</code>{' '}
                plus any of the fault fields from the API. An unknown field is an error, so a typo doesn’t get ignored.
              </p>
              <CodeBlock title="Open it" code=".\nodelab.exe server web-tier.nodelab.yaml" />
            </Doc>

            <Doc id="own-code">
              <p className={p}>
                The Add node menu has only the built-in roles. Add your own node in a lab file, with{' '}
                <code className={code}>POST /api/nodes</code> or through MCP. After that its panel lets you change the command,
                image, environment and, for Docker, CPU and memory limits.
              </p>
              <CodeBlock title="mylab.nodelab.yaml" code={OWN} />
              <p className={p}>nodelab tells each node who it is and who to talk to through environment variables:</p>
              <Rows rows={env} />
              <p className={p}>
                Call your peers at the addresses in <code className={code}>NODELAB_PEERS</code> and your traffic goes through the
                proxies, so every fault above applies to it. In a container, those addresses use{' '}
                <code className={code}>host.docker.internal</code> instead of 127.0.0.1. Variables you set on the node override
                these.
              </p>
            </Doc>

            <Doc id="raftkv">
              <p className={p}>
                This is the real version of the demo at the top of the page: three raftkv processes and all six edges between
                them. With nodelab running:
              </p>
              <CodeBlock title="PowerShell" code={RUN_RAFT} />
              <p className={p}>
                <code className={code}>demo.ps1</code> writes 200 keys while you kill leaders in the UI, follows each new leader
                and reads every acknowledged key back at the end. <code className={code}>cluster.ps1 -Docker -Count 5</code> runs
                five containers instead, after <code className={code}>docker build -t raftkv:latest .</code>
              </p>
            </Doc>

            <Doc id="machines">
              <p className={p}>
                With nothing selected, the side panel’s Machines section shows a join command. Run it on another Windows machine on
                the same network, with the same <code className={code}>nodelab.exe</code>:
              </p>
              <CodeBlock title="On the other machine" code="nodelab agent --join <server-ip>:7071 --token <token>" />
              <p className={p}>
                <code className={code}>--name</code> sets how the machine is listed. The connection is TLS, and the token
                carries a hash of the server’s certificate, which the agent checks. Once a machine has joined, pick it under
                “Runs on” in any node’s panel. An agent that misses heartbeats for 3 s is marked lost, and its nodes with it.
              </p>
            </Doc>

            <Doc id="mcp">
              <p className={p}>With the server running, connect Claude Code over HTTP:</p>
              <CodeBlock title="PowerShell" code="claude mcp add --transport http nodelab http://127.0.0.1:7070/mcp" />
              <p className={p}>
                Clients that only speak stdio can run <code className={code}>nodelab mcp</code>. The 23 tools cover building and
                loading a topology, scaling groups, starting and stopping the lab, killing, stopping, pausing and restarting
                nodes, injecting and clearing faults, generating load, reading logs, metrics and messages, listing machines and
                running commands in a node.
              </p>
            </Doc>

            <Doc id="api">
              <p className={p}>
                The UI is a client of a local HTTP API on <code className={code}>127.0.0.1:7070</code>, which you can script
                against. Bodies are JSON unless noted.
              </p>
              <Rows rows={api} />
            </Doc>

            <Doc id="limits">
              <ul className={`list-disc space-y-2 pl-5 ${p}`}>
                {limits.map((l) => (
                  <li key={l}>{l}</li>
                ))}
              </ul>
            </Doc>

            <Doc id="trouble">
              <Rows rows={trouble} />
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
