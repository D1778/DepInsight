import { useEffect, useRef, useState } from 'react'

export default function CopyButton({ text, label = 'Copy', className = '' }) {
  const [copied, setCopied] = useState(false)
  const timer = useRef(null)

  useEffect(() => () => clearTimeout(timer.current), [])

  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      clearTimeout(timer.current)
      timer.current = setTimeout(() => setCopied(false), 1500)
    } catch {
      // Clipboard can be blocked (insecure context, permissions): nothing useful to show.
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      className={`rounded border border-slate-700 px-2 py-0.5 text-xs font-medium text-slate-300 transition hover:border-slate-500 hover:text-white ${className}`}
    >
      {copied ? 'Copied!' : label}
    </button>
  )
}
