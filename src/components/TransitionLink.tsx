import { type MouseEvent } from 'react'
import { flushSync } from 'react-dom'
import { Link, useLocation, useNavigate, useResolvedPath, type LinkProps } from 'react-router-dom'
import { prefersReducedMotion } from '../hooks'

/**
 * A link whose page change is a view transition, so a shared title or figure travels
 * to its new place. Moves within a page, keyboard activation, modified clicks, reduced
 * motion and browsers without view transitions change at once.
 */
export default function TransitionLink({ to, onClick, ...props }: LinkProps) {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const target = useResolvedPath(to).pathname
  const go = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e)
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    if (target === pathname || e.detail === 0 || !('startViewTransition' in document) || prefersReducedMotion()) return
    e.preventDefault()
    document.startViewTransition(() => {
      flushSync(() => navigate(to))
      // load entrances would hide the title and figure while they travel
      for (const a of document.getAnimations()) if ((a as CSSAnimation).animationName === 'enter') a.finish()
    })
  }
  return <Link to={to} onClick={go} {...props} />
}
