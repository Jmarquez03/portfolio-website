import { useCallback, useEffect, useRef, useState } from 'react'
import { prefersReducedMotion, useMediaQuery } from '../../hooks'
import Mushroom from './Mushroom'
import TripEffects from './TripEffects'
import TripStages, { TRIP_END } from './TripStages'

/** Mouse and keyboard desktops only */
const DESKTOP = '(min-width: 1024px) and (hover: hover) and (pointer: fine)'
const BITE_MS = 650
const STAGE_1_MS = 20_000

type Phase = 'idle' | 'bitten' | 'warning' | 'trip' | 'lair' | 'done'

const smooth = (t: number) => {
  const x = Math.min(1, Math.max(0, t))
  return x * x * (3 - 2 * x)
}

/**
 * The mushroom easter egg. A bite opens a photosensitivity warning; "Continue" starts the trip,
 * "Skip the effects" (or Esc) cuts straight to the calm lair. Wake up, or Esc, ends either one.
 */
export default function Trip() {
  const desktop = useMediaQuery(DESKTOP)
  const [phase, setPhase] = useState<Phase>('idle')
  const startedAt = useRef(0)
  const scrolledTo = useRef(0)
  const dialog = useRef<HTMLDialogElement>(null)
  const calm = useRef(false)

  const bite = () => {
    scrolledTo.current = window.scrollY
    calm.current = prefersReducedMotion()
    setPhase('bitten')
  }

  useEffect(() => {
    if (phase !== 'bitten') return
    const t = window.setTimeout(() => setPhase('warning'), BITE_MS)
    return () => window.clearTimeout(t)
  }, [phase])

  useEffect(() => {
    if (phase === 'warning') dialog.current?.showModal()
  }, [phase])

  const begin = (to: 'trip' | 'lair') => {
    dialog.current?.close()
    startedAt.current = performance.now()
    setPhase(to)
  }

  const exit = useCallback(() => {
    setPhase('done')
    window.scrollTo({ top: scrolledTo.current, behavior: 'instant' })
  }, [])

  // wake up: Esc from anywhere, or the window shrinking out of desktop
  useEffect(() => {
    if (phase !== 'trip' && phase !== 'lair') return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && exit()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [phase, exit])
  useEffect(() => {
    if (!desktop && phase !== 'idle' && phase !== 'done') {
      dialog.current?.close()
      exit()
    }
  }, [desktop, phase, exit])

  // the lair is a full screen of its own: the page behind it stays where it was
  useEffect(() => {
    if (phase !== 'lair') return
    const html = document.documentElement
    html.style.overflow = 'hidden'
    return () => {
      html.style.overflow = ''
    }
  }, [phase])

  const getElapsed = useCallback(() => performance.now() - startedAt.current, [])
  // the trip runs its course and ends in the lair
  useEffect(() => {
    if (phase !== 'trip') return
    const t = window.setTimeout(() => begin('lair'), TRIP_END * 1000 - (performance.now() - startedAt.current))
    return () => window.clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase])

  const getIntensity = useCallback(() => smooth((performance.now() - startedAt.current) / STAGE_1_MS), [])

  if (!desktop) return null
  return (
    <>
      <Mushroom bitten={phase !== 'idle'} inert={phase !== 'idle'} onBite={bite} />

      <dialog
        ref={dialog}
        aria-labelledby="trip-warning-title"
        className="resume-dialog material m-auto w-[min(34rem,calc(100vw-2rem))] rounded-2xl border border-line-strong bg-surface p-0 text-ink"
        onCancel={(e) => {
          // not proceeding is the safe choice
          e.preventDefault()
          begin('lair')
        }}
      >
        <div className="p-6 md:p-8">
          <p className="label">Photosensitivity warning</p>
          <h2 id="trip-warning-title" tabIndex={-1} autoFocus={!calm.current} className="mt-2 text-2xl font-semibold tracking-tight text-balance outline-none">
            What comes next can trigger seizures
          </h2>
          <p className="mt-4 leading-relaxed text-muted">
            It has flashing lights, glitching and strong colour changes. If you have photosensitive epilepsy, or aren’t sure, choose
            Skip the effects for a calm version with none of that.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <button type="button" autoFocus={calm.current} onClick={() => begin('lair')} className="btn btn-primary">
              Skip the effects
            </button>
            <button type="button" onClick={() => begin('trip')} className="btn btn-ghost">
              Continue
            </button>
          </div>
        </div>
      </dialog>

      {phase === 'trip' && (
        <>
          <TripEffects getIntensity={getIntensity} getElapsed={getElapsed} />
          <TripStages getElapsed={getElapsed} />
          <button type="button" onClick={exit} className="trip-wake btn btn-ghost">
            Wake up <kbd className="font-mono text-xs text-muted">Esc</kbd>
          </button>
        </>
      )}

      {phase === 'lair' && <LairStub onReturn={exit} />}
    </>
  )
}

/** Stands in for the wizard's lair until it is built */
function LairStub({ onReturn }: { onReturn: () => void }) {
  return (
    <div role="dialog" aria-modal="true" aria-label="The wizard's lair" className="fixed inset-0 z-[90] grid place-items-center bg-black p-8 text-center">
      <div className="max-w-md">
        <p className="label">Wizard lair</p>
        <p className="mt-3 text-2xl font-semibold tracking-tight">The wizard isn’t home yet.</p>
        <button type="button" autoFocus onClick={onReturn} className="btn btn-primary mt-8">
          Return to the site
        </button>
      </div>
    </div>
  )
}
