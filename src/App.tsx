import { useEffect, useLayoutEffect, useRef } from 'react'
import { Navigate, Route, Routes, useLocation, useNavigationType } from 'react-router-dom'
import Nav from './components/Nav'
import Footer from './components/Footer'
import Home from './pages/Home'
import CaseStudy from './pages/CaseStudy'
import NotFound from './pages/NotFound'
import LatexPreview from './pages/LatexPreview'
import Nodelab from './pages/Nodelab'
import { ResumeProvider } from './components/Resume'

/* Where each history entry was scrolled to, kept across reloads of this tab */
const STORE = 'scroll-positions'
function stored(): [string, number][] {
  try {
    const [entry] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[]
    if (entry?.type !== 'reload' && entry?.type !== 'back_forward') return []
    return JSON.parse(sessionStorage.getItem(STORE) ?? '[]')
  } catch {
    return []
  }
}
const positions = new Map<string, number>(stored())

/**
 * Back and Forward return to where you were; a new page starts at the top (or at
 * its #hash), and moves focus to the main region so keyboard and screen-reader users
 * start at the new content. Only moves within a page scroll smoothly.
 */
function ScrollManager() {
  const { key, pathname, hash } = useLocation()
  const type = useNavigationType()
  const entry = key + pathname + hash
  const current = useRef(entry)
  const last = useRef<{ entry: string; pathname: string } | null>(null)

  useEffect(() => {
    history.scrollRestoration = 'manual'
    const save = () => positions.set(current.current, window.scrollY)
    const keep = () => {
      try {
        sessionStorage.setItem(STORE, JSON.stringify([...positions]))
      } catch {
        /* private mode: a reload starts at the top */
      }
    }
    window.addEventListener('scroll', save, { passive: true })
    window.addEventListener('pagehide', keep)
    return () => {
      window.removeEventListener('scroll', save)
      window.removeEventListener('pagehide', keep)
    }
  }, [])

  useLayoutEffect(() => {
    const from = last.current
    if (from?.entry === entry) return
    last.current = { entry, pathname }
    current.current = entry
    const samePage = from?.pathname === pathname
    const saved = type === 'POP' ? positions.get(entry) : undefined
    const target = hash ? document.getElementById(hash.slice(1)) : null

    if (saved !== undefined) window.scrollTo({ top: saved, behavior: 'instant' })
    else if (target) target.scrollIntoView({ behavior: samePage ? 'smooth' : 'instant' })
    else if (from) window.scrollTo({ top: 0, behavior: samePage ? 'smooth' : 'instant' })

    if (from && !samePage) document.getElementById('main')?.focus({ preventScroll: true })
  }, [entry, pathname, hash, type])

  return null
}

export default function App() {
  return (
    <ResumeProvider>
      <ScrollManager />
      <Nav />
      <main id="main" tabIndex={-1} className="outline-none">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/work/:slug" element={<CaseStudy />} />
          <Route path="/latex-preview" element={<LatexPreview />} />
          <Route path="/nodelab" element={<Nodelab />} />
          <Route path="/latex-compiler" element={<Navigate to="/latex-preview" replace />} />
          {/* keep links to the old Website Builder pages working */}
          <Route path="/apple" element={<Navigate to="/work/apple" replace />} />
          <Route path="/invoicecloud" element={<Navigate to="/work/invoicecloud" replace />} />
          <Route path="/experience" element={<Navigate to="/#work" replace />} />
          <Route path="/about" element={<Navigate to="/#about" replace />} />
          <Route path="/contact" element={<Navigate to="/#contact" replace />} />
          <Route path="/projects" element={<Navigate to="/#projects" replace />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      <Footer />
    </ResumeProvider>
  )
}
