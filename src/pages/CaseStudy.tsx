import { useEffect } from 'react'
import { useParams } from 'react-router-dom'
import { profile, roles } from '../data'
import PointCloudLab from '../components/PointCloudLab'
import DiffLab from '../components/DiffLab'
import TransitionLink from '../components/TransitionLink'
import NotFound from './NotFound'

export default function CaseStudy() {
  const { slug } = useParams()
  const index = roles.findIndex((r) => r.slug === slug)
  const role = roles[index]

  useEffect(() => {
    if (role) document.title = `${role.company}, ${role.title} | ${profile.name}`
    return () => {
      document.title = `${profile.name} | Software Engineer`
    }
  }, [role])

  if (!role) return <NotFound />
  const next = roles[(index + 1) % roles.length]

  return (
    <article className="pb-24 pt-28 md:pt-36">
      <div className="wrap">
        <TransitionLink to="/#work" className="link-draw label inline-flex min-h-11 items-center hover:text-ink">
          ← All experience
        </TransitionLink>

        <header className="mt-8 grid gap-10 border-b border-line pb-14 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <p className="label num enter enter-1">
              {role.dates} · {role.place}
            </p>
            <h1 className="enter enter-2 mt-4 text-5xl font-semibold leading-[1.02] tracking-[-0.035em] md:text-7xl">
              <span className="inline-block" style={{ viewTransitionName: `vt-title-${role.slug}` }}>
                {role.company}
              </span>
            </h1>
            <p className="enter enter-3 mt-3 text-xl text-muted">{role.title}</p>
            <p className="enter enter-4 mt-8 max-w-2xl text-lg leading-relaxed text-ink/85">{role.summary}</p>
          </div>
          <div className="enter enter-4 lg:col-span-4 lg:self-end lg:text-right">
            <p className="num text-6xl font-semibold tracking-[-0.04em] text-accent md:text-7xl">
              <span className="inline-block" style={{ viewTransitionName: `vt-figure-${role.slug}` }}>
                {role.metric.value}
              </span>
            </p>
            <p className="mt-2 text-muted">{role.metric.label}</p>
          </div>
        </header>

        {role.lab === 'pointcloud' && (
          <section className="border-b border-line py-16 md:py-24" aria-labelledby="lab-title">
            <h2 id="lab-title" className="text-2xl font-semibold tracking-tight md:text-3xl">
              Try it: filter and cluster a scan
            </h2>
            <p className="mt-3 max-w-2xl text-muted">
              Remove the noise from a synthetic scan, then let clustering find the objects.
            </p>
            <div className="mt-8">
              <PointCloudLab />
            </div>
            <p className="mt-5 max-w-2xl text-sm leading-relaxed text-muted">
              A simplified version of the processing I built for scans distorted by layered glass. No Apple data is used here.
            </p>
          </section>
        )}

        <section className="grid gap-10 border-b border-line py-14 lg:grid-cols-12" aria-labelledby="impact-title">
          <div className="lg:col-span-4">
            <h2 id="impact-title" className="text-2xl font-semibold tracking-tight md:text-3xl">
              What I delivered
            </h2>
            <div className="mt-6 flex flex-wrap gap-2">
              {role.stack.map((s) => (
                <span key={s} className="chip">
                  {s}
                </span>
              ))}
            </div>
          </div>
          <ul className="space-y-5 lg:col-span-8">
            {role.bullets.map((b) => (
              <li key={b} className="flex gap-4 text-lg leading-relaxed text-ink/85">
                <span className="mt-3 h-px w-4 shrink-0 bg-accent" aria-hidden />
                {b}
              </li>
            ))}
          </ul>
        </section>

        {role.story && (
          <div className="border-b border-line py-10 md:py-14">
            {role.story.map((s) => (
              <section key={s.heading} className="grid gap-4 py-5 lg:grid-cols-12 lg:gap-10">
                <h2 className="text-2xl font-semibold tracking-tight md:text-3xl lg:col-span-4">{s.heading}</h2>
                <div className="space-y-4 text-lg leading-relaxed text-muted lg:col-span-8">
                  {s.body.map((p) => (
                    <p key={p}>{p}</p>
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}

        {role.lab === 'diff' && (
          <section className="border-b border-line py-16 md:py-24" aria-labelledby="lab-title">
            <h2 id="lab-title" className="text-2xl font-semibold tracking-tight md:text-3xl">
              Try it: let a 4-way diff isolate a regression
            </h2>
            <p className="mt-3 max-w-2xl text-muted">
              Replay a recorded session on a new build and see where the recorded and replayed runtime and UI states disagree.
            </p>
            <div className="mt-8">
              <DiffLab />
            </div>
            <p className="mt-5 max-w-2xl text-sm leading-relaxed text-muted">
              A simplified simulation of one feature I built into RecNPlay. Where the four states disagree tells you what kind of
              bug it is, and turning the mutex off shows the race it prevents. No Oracle code or data is used here.
            </p>
          </section>
        )}

        {role.image && (
          <div className="mt-14 overflow-hidden rounded-2xl border border-line">
            <img src={role.image} alt={`Jorge Marquez at ${role.company}`} width={1600} height={900} loading="lazy" decoding="async" className="aspect-[16/9] w-full object-cover" style={{ objectPosition: role.imagePosition, aspectRatio: role.imageAspect }} />
          </div>
        )}

        <TransitionLink to={`/work/${next.slug}`} className="card group mt-14 flex items-center justify-between gap-6 p-6 md:p-8">
          <div>
            <p className="label">Next role</p>
            <p className="mt-2 text-2xl font-semibold tracking-tight md:text-3xl">
              <span className="inline-block" style={{ viewTransitionName: `vt-title-${next.slug}` }}>
                {next.company}
              </span>{' '}
              <span className="text-muted">· {next.title}</span>
            </p>
          </div>
          <span className="text-3xl text-accent transition-transform group-hover:translate-x-1" aria-hidden>
            →
          </span>
        </TransitionLink>
      </div>
    </article>
  )
}
