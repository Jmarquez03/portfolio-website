import { roles } from '../data'
import TransitionLink from './TransitionLink'

export default function Experience() {
  return (
    <section id="work" className="border-t border-line pb-28 pt-16 md:pb-40 md:pt-20" aria-labelledby="work-title">
      <div className="wrap">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="label">Experience</p>
            <h2 id="work-title" className="mt-3 text-4xl font-semibold tracking-[-0.03em] md:text-5xl">
              Where I've shipped
            </h2>
          </div>
          <p className="max-w-sm text-muted">
            Four roles across restaurant systems, test tooling, sensor data and enterprise identity, each with a full case study.
          </p>
        </div>

        <ol className="mt-14 border-t border-line">
          {roles.map((r) => (
            <li key={r.slug} className="border-b border-line">
              <TransitionLink
                to={`/work/${r.slug}`}
                className="group relative grid gap-x-8 gap-y-4 py-8 md:grid-cols-12 md:items-center md:py-10"
              >
                <div className="md:col-span-4">
                  <p className="num font-mono text-xs text-muted">{r.dates}</p>
                  <h3 className="mt-2 text-2xl font-semibold tracking-tight">
                    <span className="inline-block" style={{ viewTransitionName: `vt-title-${r.slug}` }}>
                      {r.company}
                    </span>
                    <span
                      className="ml-2 inline-block text-muted transition-[transform,color] duration-200 ease-out group-hover:translate-x-1 group-hover:text-accent group-focus-visible:text-accent"
                      aria-hidden
                    >
                      →
                    </span>
                  </h3>
                  <p className="mt-1 text-muted">{r.title}</p>
                </div>
                <p className="leading-relaxed text-ink/80 transition-colors group-hover:text-ink md:col-span-5">{r.summary}</p>
                <div className="md:col-span-3 md:text-right">
                  <p className="num text-4xl font-semibold tracking-[-0.03em] text-accent">
                    <span className="inline-block" style={{ viewTransitionName: `vt-figure-${r.slug}` }}>
                      {r.metric.value}
                    </span>
                  </p>
                  <p className="mt-1 text-sm text-muted">{r.metric.label}</p>
                </div>
              </TransitionLink>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
