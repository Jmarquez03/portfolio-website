import { useEffect, useRef } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import Nav from './components/Nav'
import Footer from './components/Footer'
import Home from './pages/Home'
import CaseStudy from './pages/CaseStudy'
import NotFound from './pages/NotFound'
import LatexPreview from './pages/LatexPreview'
import { ResumeProvider } from './components/Resume'

/**
 * Scroll to #hash targets after navigation, or to the top on a new page.
 * On a new page, focus moves to the main region so keyboard and screen-reader
 * users start at the new content instead of the link they just activated.
 */
function ScrollManager() {
  const { pathname, hash } = useLocation()
  const first = useRef(true)
  useEffect(() => {
    const initial = first.current
    first.current = false
    if (hash) {
      const el = document.getElementById(hash.slice(1))
      if (el) {
        el.scrollIntoView()
        return
      }
    }
    window.scrollTo(0, 0)
    if (!initial) document.getElementById('main')?.focus({ preventScroll: true })
  }, [pathname, hash])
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
