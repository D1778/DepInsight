import { useMemo, useState } from 'react'
import { STATUS_LABELS, STATUS_ORDER, statusSeverity } from '../utils/scan'
import StatusBadge from './StatusBadge'
import UpgradeCommand from './UpgradeCommand'

const TYPE_FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'dependency', label: 'Dependencies' },
  { id: 'devDependency', label: 'Dev' },
]

const ACTIVITY_STYLES = {
  active: 'text-emerald-400',
  inactive: 'text-yellow-400',
  abandoned: 'text-red-400',
  unknown: 'text-slate-500',
}

const chip = (active) =>
  `rounded-md px-3 py-1 text-xs font-medium transition ${
    active ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-slate-100'
  }`

export default function PackageTable({ packages }) {
  const [statusFilter, setStatusFilter] = useState('all')
  const [typeFilter, setTypeFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [worstFirst, setWorstFirst] = useState(true)

  const counts = useMemo(() => {
    const c = {}
    for (const p of packages) c[p.status] = (c[p.status] || 0) + 1
    return c
  }, [packages])

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase()
    return packages
      .filter((p) => statusFilter === 'all' || p.status === statusFilter)
      .filter((p) => typeFilter === 'all' || p.type === typeFilter)
      .filter((p) => !term || p.name.toLowerCase().includes(term))
      .sort((a, b) => {
        const bySeverity = statusSeverity(a.status) - statusSeverity(b.status)
        return (worstFirst ? bySeverity : -bySeverity) || a.name.localeCompare(b.name)
      })
  }, [packages, statusFilter, typeFilter, search, worstFirst])

  const presentStatuses = STATUS_ORDER.filter((s) => counts[s])

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex flex-wrap gap-1 rounded-lg border border-slate-800 bg-slate-900 p-1">
          <button type="button" className={chip(statusFilter === 'all')} onClick={() => setStatusFilter('all')}>
            All ({packages.length})
          </button>
          {presentStatuses.map((s) => (
            <button
              key={s}
              type="button"
              className={chip(statusFilter === s)}
              onClick={() => setStatusFilter(s)}
            >
              {STATUS_LABELS[s]} ({counts[s]})
            </button>
          ))}
        </div>

        <div className="flex gap-1 rounded-lg border border-slate-800 bg-slate-900 p-1">
          {TYPE_FILTERS.map(({ id, label }) => (
            <button key={id} type="button" className={chip(typeFilter === id)} onClick={() => setTypeFilter(id)}>
              {label}
            </button>
          ))}
        </div>

        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search packages…"
          aria-label="Search packages"
          className="min-w-40 flex-1 rounded-md border border-slate-700 bg-slate-900 px-3 py-1.5 text-sm text-slate-100 placeholder-slate-500 outline-none focus:border-sky-500"
        />
      </div>

      <div className="mt-4 overflow-x-auto rounded-lg border border-slate-800">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-900 text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-3 py-2 font-medium">Package</th>
              <th className="px-3 py-2 font-medium">Type</th>
              <th className="px-3 py-2 font-medium">Declared</th>
              <th className="px-3 py-2 font-medium">Current</th>
              <th className="px-3 py-2 font-medium">Latest</th>
              <th className="px-3 py-2 font-medium">
                <button
                  type="button"
                  onClick={() => setWorstFirst((v) => !v)}
                  className="inline-flex items-center gap-1 uppercase tracking-wide hover:text-slate-200"
                  title="Sort by status severity"
                >
                  Status <span aria-hidden="true">{worstFirst ? '↓' : '↑'}</span>
                  <span className="sr-only">
                    {worstFirst ? 'sorted worst first' : 'sorted best first'}
                  </span>
                </button>
              </th>
              <th className="px-3 py-2 font-medium">Activity</th>
              <th className="px-3 py-2 font-medium">License</th>
              <th className="px-3 py-2 font-medium">Upgrade</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {rows.map((p) => (
              <tr key={`${p.type}:${p.name}`} className="align-top hover:bg-slate-900/50">
                <td className="px-3 py-2.5">
                  <span className="font-mono text-slate-100">{p.name}</span>
                  {p.deprecatedMessage && (
                    <p className="mt-1 max-w-xs text-xs text-red-300/80" title={p.deprecatedMessage}>
                      {p.deprecatedMessage}
                    </p>
                  )}
                </td>
                <td className="px-3 py-2.5 text-slate-400">
                  {p.type === 'devDependency' ? 'dev' : 'dep'}
                </td>
                <td className="px-3 py-2.5 font-mono text-xs text-slate-400">{p.declaredRange || '—'}</td>
                <td className="px-3 py-2.5 font-mono text-xs">{p.currentVersion || '—'}</td>
                <td className="px-3 py-2.5 font-mono text-xs">{p.latestVersion || '—'}</td>
                <td className="px-3 py-2.5">
                  <StatusBadge status={p.status} />
                </td>
                <td className={`px-3 py-2.5 text-xs ${ACTIVITY_STYLES[p.activity] || ACTIVITY_STYLES.unknown}`}>
                  {p.activity || 'unknown'}
                </td>
                <td className="px-3 py-2.5 text-xs">
                  {p.license ? (
                    <span className={p.licenseRisk === 'review' ? 'text-amber-400' : 'text-slate-400'}>
                      {p.license}
                      {p.licenseRisk === 'review' && ' (review)'}
                    </span>
                  ) : (
                    <span className="text-slate-600">unknown</span>
                  )}
                </td>
                <td className="px-3 py-2.5">
                  <UpgradeCommand pkg={p} />
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={9} className="px-3 py-10 text-center text-slate-500">
                  No packages match your filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
