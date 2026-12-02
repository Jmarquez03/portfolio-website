import { useEffect, useState } from 'react'
import CodeBlock from '../components/CodeBlock'
import { profile } from '../data'
import TransitionLink from '../components/TransitionLink'

const REPO = 'https://github.com/Jmarquez03/latex-compiler'

const SLASH_INSTALL = `/plugin marketplace add Jmarquez03/latex-compiler
/plugin install latex-preview@latex-compiler`

const SHELL_INSTALL = `claude plugin marketplace add Jmarquez03/latex-compiler
claude plugin install latex-preview@latex-compiler`

const CLONE = 'git clone https://github.com/Jmarquez03/latex-compiler'

// mirrors the "Using with other agents" section of the repository README
const AGENT_RULES = [
  '## LaTeX documents',
  '',
  'After writing or editing any `.tex` file, compile it and check the rendered pages before saying it is done.',
  '',
  'Tool (Bash/zsh; on Windows PowerShell use `<repo>/plugins/latex-preview/bin/latex-preview.ps1`):',
  '',
  '    sh <repo>/plugins/latex-preview/bin/latex-preview <command> [options]',
  '',
  '- `compile <file.tex or folder>`: builds the PDF and prints a short report. Exit 0 = built, 1 = build failed, 2 = bad input, 3 = missing engine or dependencies.',
  '- `render <file.tex or .pdf>`: a contact sheet of all pages plus page 1 as PNGs. `--pages 3,5-7` renders those pages; `--pages 4 --region 0,0.5,1,1` zooms into part of a page (fractions x0,y0,x1,y1 from the top-left).',
  '- `doctor`: shows what is installed and what is missing.',
  '',
  'Workflow:',
  '1. Compile. Fix every error, missing package or file, undefined reference or citation, multiply defined label, overfull box over 10pt, and missing character, then compile again. Repeat until the status is `OK`.',
  '2. Run `render` and open every image path it prints: the contact sheet for overall layout, page 1, and each page named in an overfull warning (`~page N`). Zoom with `--region` only when something needs a closer look.',
  "3. Tell me what you checked and fixed, and anything you couldn't fix.",
  '',
  'Rules:',
  '- If compile exits 3 or render says dependencies are missing, run `doctor` and ask me before installing anything. Then run the command it suggests (`install-tectonic`, `setup`).',
  '- Never use `--shell-escape` without asking me first; it lets the document run arbitrary commands.',
  '- Only delete files inside `.latex-build/`.',
].join('\n')

// real output from the plugin for the sample document, file paths shortened
const demo = [
  {
    id: 'before',
    tab: 'First build',
    report: `LaTeX build: OK, NEEDS FIXES  (engine: tectonic, main: report.tex)
Overfull boxes > 10pt (1):
  report.tex lines 25--34: 128.6pt too wide, ~page 1
PDF: report.pdf (1 page)`,
    note: 'The PDF built, so a compile-only check would pass. The report says a box is too wide, and the rendered page shows the table running off the right edge with its last column cut away.',
    image: '/images/latex-preview/overfull.png',
    alt: 'Rendered page of the sample report. The results table runs past the right edge of the paper, cutting off the Runtime column.',
  },
  {
    id: 'after',
    tab: 'After the fix',
    report: `LaTeX build: OK  (engine: tectonic, main: report.tex)
PDF: report.pdf (1 page)`,
    note: 'With shorter column headings the table fits. The agent renders the page again to confirm it before reporting back.',
    image: '/images/latex-preview/fixed.png',
    alt: 'Rendered page of the sample report after the fix. The results table is centred and all four columns are visible.',
  },
]

const capabilities = [
  {
    title: 'Compiles the project',
    body: 'Uses latexmk when you have a TeX distribution and Tectonic otherwise. Picks pdfLaTeX, XeLaTeX or LuaLaTeX for latexmk, and handles multi-file projects and bibliographies.',
  },
  {
    title: 'Shortens the log',
    body: 'Errors with file and line, missing packages and files, undefined references and citations, overfull boxes over 10pt with their page, and characters the font lacks. Plain text or JSON.',
  },
  {
    title: 'Shows the pages',
    body: 'Renders a contact sheet of every page, full pages at 110 DPI and zoomed regions at higher resolution, so the agent can see what you would see.',
  },
  {
    title: 'Stays tidy',
    body: 'Build files go to a .latex-build folder that ignores itself in git. The finished PDF is copied next to your .tex file.',
  },
]

const prompts = [
  'Write my resume in LaTeX and make sure it fits on one page.',
  'This paper fails to build. Find out why and fix it.',
  'Check my slides for anything running off the page.',
]

const commands = [
  { name: 'compile <file or folder>', does: 'Builds the PDF and prints the short report, including the page count.' },
  { name: 'render <file or pdf>', does: 'Writes PNGs: a contact sheet plus page 1, chosen pages with --pages, or a zoom with --region.' },
  { name: 'doctor', does: 'Lists what is installed, what is missing and how to install it.' },
  { name: 'setup', does: 'Creates a private Python environment with the two rendering libraries, pypdfium2 and Pillow.' },
  { name: 'install-tectonic', does: 'Downloads the official Tectonic release (about 50 MB) into the plugin’s data folder.' },
]

const safeguards = [
  'The agent is instructed to ask before installing anything. No admin rights are needed for Tectonic, and nothing is added to your PATH.',
  'The Tectonic download is checked against the SHA-256 digest GitHub publishes for the release file.',
  'Shell escape, which lets a document run commands, is off by default, and the skill tells the agent to ask you first.',
  'Network access is needed for installs (GitHub and PyPI) and for the TeX packages Tectonic fetches as documents need them.',
]

const methods = [
  { id: 'claude', label: 'Claude Code' },
  { id: 'other', label: 'Other agents' },
] as const

const h2 = 'text-2xl font-semibold tracking-tight md:text-3xl'

function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: readonly { id: T; label: string }[]
  value: T
  onChange: (id: T) => void
}) {
  return (
    <div role="group" aria-label={label} className="inline-flex flex-wrap gap-1 self-start rounded-full border border-line p-1">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          aria-pressed={value === o.id}
          onClick={() => onChange(o.id)}
          className={`min-h-11 rounded-full px-5 text-sm font-medium transition-colors ${
            value === o.id ? 'bg-accent text-bg' : 'text-muted hover:text-ink'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <li className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-[2.5rem_minmax(0,1fr)]">
      <span className="num grid size-10 place-items-center rounded-full border border-line-strong font-mono text-sm text-accent" aria-hidden>
        {n}
      </span>
      <div className="min-w-0 space-y-4">
        <h3 className="pt-1.5 text-xl font-semibold tracking-tight">{title}</h3>
        {children}
      </div>
    </li>
  )
}

export default function LatexPreview() {
  const [view, setView] = useState('before')
  const [method, setMethod] = useState<(typeof methods)[number]['id']>('claude')
  const shown = demo.find((d) => d.id === view) ?? demo[0]

  useEffect(() => {
    document.title = `latex-preview: LaTeX plugin for AI agents | ${profile.name}`
    return () => {
      document.title = `${profile.name} | Software Engineer`
    }
  }, [])

  return (
    <article className="pb-24 pt-28 md:pt-36">
      <div className="wrap">
        <TransitionLink to="/#projects" className="link-draw label inline-flex min-h-11 items-center hover:text-ink">
          ← All projects
        </TransitionLink>

        <header className="mt-8 grid grid-cols-1 gap-10 border-b border-line pb-14 lg:grid-cols-12 lg:items-end">
          <div className="min-w-0 lg:col-span-6">
            <p className="label enter enter-1">Open source · MIT · Claude Code plugin</p>
            <h1 translate="no" className="enter enter-2 mt-4 text-5xl font-semibold leading-[1.02] tracking-[-0.035em] md:text-7xl">
              <span className="inline-block" style={{ viewTransitionName: 'vt-title-latex-preview' }}>
                latex-preview
              </span>
            </h1>
            <p className="enter enter-3 mt-6 max-w-xl text-lg leading-relaxed text-ink/85">
              A tool I built so AI agents can compile the LaTeX they write, read a short build report, and look at the rendered
              pages before they tell you the document is done.
            </p>
            <div className="enter enter-4 mt-8 flex flex-wrap gap-3">
              <a href="#install" className="btn btn-primary">
                Install it
              </a>
              <a href={REPO} target="_blank" rel="noreferrer" className="btn btn-ghost">
                View on GitHub
              </a>
            </div>
          </div>
          <div className="enter enter-4 min-w-0 lg:col-span-6">
            <CodeBlock title="Install in Claude Code" code={SLASH_INSTALL} />
          </div>
        </header>

        <section className="border-b border-line py-16 md:py-24" aria-labelledby="demo-title">
          <h2 id="demo-title" className={h2}>
            A build that passes can still be wrong
          </h2>
          <p className="mt-3 max-w-2xl text-muted">
            A sample report with one table that is too wide, compiled and rendered with the plugin.
          </p>
          <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
            <div className="min-w-0 space-y-5 lg:col-span-6">
              <Segmented label="Build shown" options={demo.map((d) => ({ id: d.id, label: d.tab }))} value={view} onChange={setView} />
              <div aria-live="polite" className="space-y-5">
                <pre
                  tabIndex={0}
                  aria-label="Build report"
                  translate="no"
                  className="card overflow-x-auto p-4 font-mono text-[0.8125rem] leading-relaxed text-ink/90"
                >
                  <code>{shown.report}</code>
                </pre>
                <p className="text-lg leading-relaxed text-muted">{shown.note}</p>
              </div>
            </div>
            <a
              href={shown.image}
              target="_blank"
              rel="noreferrer"
              className="mx-auto block w-full max-w-lg self-start overflow-hidden rounded-lg border border-line-strong bg-white lg:col-span-6"
            >
              <img src={shown.image} alt={shown.alt} width={1275} height={1651} decoding="async" className="h-auto w-full" />
              <span className="sr-only">Open the full-size page image in a new tab</span>
            </a>
          </div>
        </section>

        <section className="border-b border-line py-14" aria-labelledby="can-title">
          <h2 id="can-title" className={h2}>
            How it checks a document
          </h2>
          <ul className="mt-8 grid gap-5 md:grid-cols-2">
            {capabilities.map((c) => (
              <li key={c.title} className="card p-6">
                <h3 className="text-xl font-semibold tracking-tight">{c.title}</h3>
                <p className="mt-3 leading-relaxed text-muted">{c.body}</p>
              </li>
            ))}
          </ul>
        </section>

        <section id="install" className="border-b border-line py-16 md:py-24" aria-labelledby="install-title">
          <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
            <h2 id="install-title" className={h2}>
              Install it
            </h2>
            <Segmented label="Your agent" options={methods} value={method} onChange={setMethod} />
          </div>

          {method === 'claude' ? (
            <ol className="mt-10 max-w-3xl space-y-10">
              <Step n={1} title="Add the marketplace and install the plugin">
                <p className="leading-relaxed text-muted">Type these into a Claude Code session, one at a time:</p>
                <CodeBlock title="Claude Code commands" code={SLASH_INSTALL} />
                <p className="leading-relaxed text-muted">Or run them from your terminal instead:</p>
                <CodeBlock title="Terminal commands" code={SHELL_INSTALL} />
              </Step>
              <Step n={2} title="Check the requirements">
                <p className="leading-relaxed text-muted">
                  You need Python 3.9 or newer (a python.org, Homebrew or Linux distribution build, not MSYS or MinGW). You do
                  not need TeX installed first: on first use Claude runs a check, tells you what is missing, and installs it only
                  with your OK.
                </p>
              </Step>
              <Step n={3} title="Use it">
                <p className="leading-relaxed text-muted">
                  Start a new session. Claude uses the skill on its own after writing or editing a .tex file, or you can run the
                  command yourself:
                </p>
                <CodeBlock title="Compile and check a document" code="/latex-preview:latex paper.tex" />
              </Step>
            </ol>
          ) : (
            <ol className="mt-10 max-w-3xl space-y-10">
              <Step n={1} title="Clone the repository">
                <p className="leading-relaxed text-muted">
                  The plugin packaging is specific to Claude Code, but the tool inside is an ordinary command-line program. Your
                  agent needs to run shell commands, and to view images if it is going to check pages visually. Clone it somewhere
                  permanent.
                </p>
                <CodeBlock title="Terminal command" code={CLONE} />
              </Step>
              <Step n={2} title="Tell your agent how to use it">
                <p className="leading-relaxed text-muted">
                  Paste this into the instruction file your agent reads (AGENTS.md for most tools) and replace{' '}
                  <code translate="no" className="font-mono text-sm text-ink">
                    &lt;repo&gt;
                  </code>{' '}
                  with the path to your clone.
                </p>
                <CodeBlock title="Agent instructions" code={AGENT_RULES} wrap />
              </Step>
              <Step n={3} title="Check the requirements, then ask for a document">
                <p className="leading-relaxed text-muted">
                  You need Python 3.9 or newer. If the first compile reports something missing, the agent runs the doctor command
                  and should ask you before installing anything.
                </p>
              </Step>
            </ol>
          )}
        </section>

        <section className="grid grid-cols-1 gap-8 border-b border-line py-10 lg:grid-cols-12" aria-labelledby="ask-title">
          <h2 id="ask-title" className={`${h2} lg:col-span-4`}>
            Things to ask for
          </h2>
          <ul className="space-y-4 lg:col-span-8">
            {prompts.map((p) => (
              <li key={p} className="card px-5 py-4 text-lg text-ink/85">
                “{p}”
              </li>
            ))}
          </ul>
        </section>

        <section className="grid grid-cols-1 gap-8 border-b border-line py-10 lg:grid-cols-12" aria-labelledby="cmd-title">
          <div className="lg:col-span-4">
            <h2 id="cmd-title" className={h2}>
              Commands your agent runs
            </h2>
            <p className="mt-3 text-muted">They also work when you type them yourself.</p>
          </div>
          <dl className="min-w-0 divide-y divide-line border-y border-line lg:col-span-8">
            {commands.map((c) => (
              <div key={c.name} className="grid gap-2 py-4 md:grid-cols-[15rem_1fr] md:gap-6">
                <dt translate="no" className="font-mono text-sm leading-relaxed text-ink">
                  {c.name}
                </dt>
                <dd className="leading-relaxed text-muted">{c.does}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="grid grid-cols-1 gap-8 py-10 lg:grid-cols-12" aria-labelledby="safe-title">
          <h2 id="safe-title" className={`${h2} lg:col-span-4`}>
            What it installs and when it asks
          </h2>
          <ul className="space-y-5 lg:col-span-8">
            {safeguards.map((s) => (
              <li key={s} className="flex gap-4 text-lg leading-relaxed text-ink/85">
                <span className="mt-3 h-px w-4 shrink-0 bg-accent" aria-hidden />
                {s}
              </li>
            ))}
          </ul>
        </section>

        <div className="card flex flex-col items-start gap-5 p-6 md:flex-row md:items-center md:justify-between md:p-8">
          <p className="text-2xl font-semibold tracking-tight">Found a bug or want a feature?</p>
          <a href={`${REPO}/issues`} target="_blank" rel="noreferrer" className="btn btn-ghost">
            Open an issue
          </a>
        </div>
      </div>
    </article>
  )
}
