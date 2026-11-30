import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { profile } from '../data'
import { useMediaQuery } from '../hooks'
import { useResumeChooser } from './Resume'
import TransitionLink from './TransitionLink'

const links = [
  { to: '/#work', label: 'Work' },
  { to: '/#projects', label: 'Projects' },
  { to: '/#about', label: 'About' },
  { to: '/#contact', label: 'Contact' },
]

/* The mark has depth as it turns: dimmed copies half a pixel apart between two bright faces */
const LAYERS = [-2, -1.5, -1, -0.5, 0, 0.5, 1, 1.5, 2]

export default function Nav() {
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const openResume = useResumeChooser()
  const { key } = useLocation()
  const wide = useMediaQuery('(min-width: 768px)')
  const toggle = useRef<HTMLButtonElement>(null)

  /* close on every navigation (including Back) and when the screen grows */
  useEffect(() => setOpen(false), [key, wide])
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8)
    on()
    window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])
  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : ''
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setOpen(false)
      toggle.current?.focus()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  /* unlock scrolling before the new page is scrolled into place */
  const close = () => {
    document.body.style.overflow = ''
    setOpen(false)
  }

  return (
    <header
      className={`site-header fixed inset-x-0 top-0 z-50 border-b transition-colors duration-(--dur-hover) ${
        scrolled || open ? 'material border-line bg-bg/80 backdrop-blur-xl backdrop-saturate-150' : 'border-transparent'
      }`}
    >
      <a
        href="#main"
        onClick={(e) => {
          e.preventDefault()
          document.getElementById('main')?.focus()
        }}
        className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-4 focus:z-50 focus:rounded-md focus:bg-accent focus:px-3 focus:py-2 focus:text-ui focus:text-bg"
      >
        Skip to content
      </a>
      <nav className="wrap flex h-16 items-center justify-between" aria-label="Main">
        <TransitionLink to="/" onClick={close} className="flex min-h-11 items-center gap-2.5 text-ui font-medium">
          <span className="logo-stage block h-7 w-[2.5625rem]" aria-hidden>
            <span className="logo-spin block size-full">
              {LAYERS.map((z) => (
                <img
                  key={z}
                  src="/images/logo.png"
                  alt=""
                  width={402}
                  height={274}
                  style={{ transform: `translateZ(${z}px)`, filter: Math.abs(z) < 2 ? 'brightness(0.55)' : undefined }}
                />
              ))}
            </span>
          </span>
          <span translate="no">{profile.name}</span>
        </TransitionLink>

        <ul className="hidden items-center gap-1 md:flex">
          {links.map((l) => (
            <li key={l.to}>
              <TransitionLink to={l.to} className="inline-flex min-h-11 items-center rounded-md px-3 text-ui text-second transition-colors hover:text-ink">
                {l.label}
              </TransitionLink>
            </li>
          ))}
          <li className="ml-3">
            <button type="button" onClick={openResume} aria-haspopup="dialog" className="btn btn-ghost">
              Resume
            </button>
          </li>
        </ul>

        <button
          ref={toggle}
          type="button"
          className="-mr-2 grid size-11 place-items-center rounded-md md:hidden"
          aria-expanded={open}
          aria-controls="mobile-menu"
          aria-label={open ? 'Close menu' : 'Open menu'}
          onClick={() => setOpen((o) => !o)}
        >
          <span className="relative block h-3 w-5">
            <span
              className={`absolute left-0 h-[1.5px] w-5 rounded-full bg-ink transition-[top,rotate] duration-(--dur-menu) ease-move motion-reduce:transition-none ${open ? 'top-[5.25px] rotate-45' : 'top-0'}`}
            />
            <span
              className={`absolute left-0 h-[1.5px] w-5 rounded-full bg-ink transition-[top,rotate] duration-(--dur-menu) ease-move motion-reduce:transition-none ${open ? 'top-[5.25px] -rotate-45' : 'top-[10.5px]'}`}
            />
          </span>
        </button>
      </nav>

      <div
        id="mobile-menu"
        data-open={open || undefined}
        inert={!open}
        className="menu absolute inset-x-0 top-16 h-[calc(100dvh-4rem)] overflow-y-auto overscroll-contain border-t border-line bg-bg md:hidden"
      >
        <ul className="wrap flex flex-col pt-2 pb-10">
          {links.map((l) => (
            <li key={l.to}>
              <TransitionLink to={l.to} onClick={close} className="flex min-h-14 items-center border-b border-line text-lead">
                {l.label}
              </TransitionLink>
            </li>
          ))}
          <li className="pt-6">
            <button
              type="button"
              aria-haspopup="dialog"
              onClick={() => {
                close()
                openResume()
              }}
              className="btn btn-primary w-full"
            >
              Download resume
            </button>
          </li>
        </ul>
      </div>
    </header>
  )
}
