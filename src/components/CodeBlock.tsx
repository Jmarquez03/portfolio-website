import { useEffect, useState } from 'react'

/** A command or snippet with a copy button */
export default function CodeBlock({ title, code, wrap }: { title: string; code: string; wrap?: boolean }) {
  const [status, setStatus] = useState<'idle' | 'copied' | 'failed'>('idle')

  useEffect(() => {
    if (status === 'idle') return
    const t = window.setTimeout(() => setStatus('idle'), 2000)
    return () => window.clearTimeout(t)
  }, [status])

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code)
      setStatus('copied')
    } catch {
      setStatus('failed')
    }
  }

  return (
    <figure className="card min-w-0 overflow-hidden">
      <figcaption className="flex items-center justify-between gap-4 border-b border-line py-1 pl-4 pr-1">
        <span className="label">{title}</span>
        <button
          type="button"
          onClick={copy}
          aria-label={`Copy: ${title}`}
          className="min-h-11 shrink-0 rounded-lg px-3 text-sm text-ink transition-colors hover:text-accent"
        >
          {status === 'copied' ? 'Copied' : status === 'failed' ? 'Select and copy' : 'Copy'}
        </button>
        <span className="sr-only" aria-live="polite">
          {status === 'copied' ? 'Copied to clipboard' : status === 'failed' ? 'Copy failed. Select the text instead.' : ''}
        </span>
      </figcaption>
      <pre
        tabIndex={0}
        aria-label={title}
        translate="no"
        className={`overflow-x-auto p-4 font-mono text-[0.8125rem] leading-relaxed text-ink/90 ${wrap ? 'whitespace-pre-wrap break-words' : ''}`}
      >
        <code>{code}</code>
      </pre>
    </figure>
  )
}
