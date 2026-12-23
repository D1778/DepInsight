import { formatYearsAgo } from '../utils/scan'

export default function AbandonedAlert({ packages }) {
  const abandoned = packages.filter((p) => p.activity === 'abandoned')
  if (abandoned.length === 0) return null

  return (
    <div role="alert" className="rounded-lg border border-amber-700/60 bg-amber-950/30 p-4">
      <p className="text-sm font-semibold text-amber-300">
        {abandoned.length} abandoned package{abandoned.length === 1 ? '' : 's'}
      </p>
      <p className="mt-1 text-xs text-amber-200/70">
        Their latest release is more than 2 years old. Consider replacing them.
      </p>
      <ul className="mt-3 space-y-1 text-sm text-amber-100">
        {abandoned.map((p) => (
          <li key={`${p.type}:${p.name}`}>
            <span className="font-mono">{p.name}</span>
            <span className="text-amber-200/70">
              {' '}
              — last published {p.lastPublished ? formatYearsAgo(p.lastPublished) : 'a long time ago'}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
