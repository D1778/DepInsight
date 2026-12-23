import { useCallback, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { getProjects, getProjectScans } from '../api/scans'
import CompareView from '../components/CompareView'
import ErrorBox from '../components/ErrorBox'
import GradeBadge from '../components/GradeBadge'
import Loader from '../components/Loader'
import ScoreChart from '../components/ScoreChart'
import useApi from '../hooks/useApi'
import { formatDate } from '../utils/scan'

const SUMMARY_PARTS = [
  ['total', 'packages'],
  ['major', 'major'],
  ['minor', 'minor'],
  ['patch', 'patch'],
  ['deprecated', 'deprecated'],
  ['abandoned', 'abandoned'],
]

function summaryText(summary = {}) {
  const parts = [`${summary.total ?? 0} packages`]
  for (const [key, label] of SUMMARY_PARTS.slice(1)) {
    if (summary[key]) parts.push(`${summary[key]} ${label}`)
  }
  return parts.join(' · ')
}

function HistoryView({ id }) {
  const fetcher = useCallback(async () => {
    const [scans, projects] = await Promise.all([getProjectScans(id), getProjects()])
    return { scans, project: projects.find((p) => p._id === id) || null }
  }, [id])
  const { status, data, error, reload } = useApi(fetcher)

  const [selected, setSelected] = useState([])
  const [comparing, setComparing] = useState(null)

  if (status === 'loading') return <Loader label="Loading history…" />

  if (status === 'error') {
    return (
      <div className="mx-auto max-w-xl space-y-4">
        <ErrorBox error={error} onRetry={error.code === 'NOT_FOUND' ? undefined : reload} />
        <Link to="/projects" className="inline-block text-sm font-medium text-sky-400 hover:text-sky-300">
          ← All projects
        </Link>
      </div>
    )
  }

  const { scans, project } = data

  function toggle(scanId) {
    setComparing(null)
    setSelected((prev) =>
      prev.includes(scanId) ? prev.filter((s) => s !== scanId) : [...prev, scanId],
    )
  }

  function compare() {
    if (selected.length !== 2) return
    // The older scan is the baseline, whatever order the boxes were ticked in.
    const [older, newer] = scans
      .filter((s) => selected.includes(s._id))
      .sort((x, y) => new Date(x.createdAt) - new Date(y.createdAt))
    setComparing({ a: older._id, b: newer._id })
  }

  return (
    <div className="space-y-6">
      <div>
        <Link to="/projects" className="text-sm text-slate-400 transition hover:text-slate-100">
          ← All projects
        </Link>
        <h1 className="mt-2 text-2xl font-semibold">{project?.name || 'Project history'}</h1>
        {project?.repoUrl && <p className="mt-1 text-sm text-slate-500">{project.repoUrl}</p>}
      </div>

      {scans.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-800 py-12 text-center">
          <p className="text-slate-400">This project has no scans yet.</p>
          <Link to="/" className="mt-3 inline-block text-sm font-medium text-sky-400 hover:text-sky-300">
            Start a new scan
          </Link>
        </div>
      ) : (
        <>
          <section>
            <h2 className="mb-3 text-lg font-semibold">Score over time</h2>
            <ScoreChart scans={scans} />
          </section>

          <section>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-semibold">Scans</h2>
              <div className="flex items-center gap-3">
                <span className="text-xs text-slate-500">
                  {selected.length === 2
                    ? '2 scans selected'
                    : `Select exactly 2 scans to compare (${selected.length} selected)`}
                </span>
                <button
                  type="button"
                  onClick={compare}
                  disabled={selected.length !== 2}
                  className="rounded-md bg-sky-500 px-4 py-1.5 text-sm font-semibold text-slate-950 transition hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Compare
                </button>
              </div>
            </div>

            <ul className="divide-y divide-slate-800 rounded-xl border border-slate-800 bg-slate-900/60">
              {scans.map((scan) => (
                <li key={scan._id} className="flex items-center gap-4 px-4 py-3">
                  <input
                    type="checkbox"
                    checked={selected.includes(scan._id)}
                    onChange={() => toggle(scan._id)}
                    aria-label={`Select scan from ${formatDate(scan.createdAt)}`}
                    className="h-4 w-4 accent-sky-500"
                  />
                  <Link
                    to={`/scans/${scan._id}`}
                    className="group flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-6 gap-y-1"
                  >
                    <span className="text-sm text-slate-200 group-hover:text-sky-400">
                      {formatDate(scan.createdAt)}
                    </span>
                    <span className="text-xs text-slate-500">{summaryText(scan.summary)}</span>
                    <GradeBadge score={scan.score} grade={scan.grade} />
                  </Link>
                </li>
              ))}
            </ul>
          </section>

          {comparing && (
            <CompareView
              key={`${comparing.a}:${comparing.b}`}
              a={comparing.a}
              b={comparing.b}
              onClose={() => setComparing(null)}
            />
          )}
        </>
      )}
    </div>
  )
}

export default function ProjectHistory() {
  const { id } = useParams()
  return <HistoryView key={id} id={id} />
}
