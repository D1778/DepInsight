import { Link } from 'react-router-dom'
import { formatDate, GRADE_STYLES, NO_GRADE_STYLE } from '../utils/scan'

const TILES = [
  { key: 'total', label: 'Total' },
  { key: 'upToDate', label: 'Up to date' },
  { key: 'patch', label: 'Patch' },
  { key: 'minor', label: 'Minor' },
  { key: 'major', label: 'Major' },
  { key: 'deprecated', label: 'Deprecated' },
  { key: 'abandoned', label: 'Abandoned' },
  { key: 'notFound', label: 'Not found' },
  { key: 'skipped', label: 'Skipped' },
]

export default function ScoreCard({ scan }) {
  const grade = scan.grade && GRADE_STYLES[scan.grade] ? scan.grade : null
  const style = grade ? GRADE_STYLES[grade] : NO_GRADE_STYLE
  const hasScore = scan.score !== null && scan.score !== undefined
  const summary = scan.summary || {}
  const project = scan.project

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-6">
      <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
        <div
          className={`flex h-32 w-32 shrink-0 flex-col items-center justify-center self-start rounded-2xl border-2 bg-slate-950 ${style.ring}`}
          aria-label={hasScore ? `Score ${scan.score}, grade ${grade}` : 'No score'}
        >
          <span className={`text-5xl font-bold leading-none ${style.text}`}>
            {hasScore ? scan.score : '—'}
          </span>
          <span className={`mt-2 text-xl font-semibold ${style.text}`}>{grade || 'No grade'}</span>
        </div>

        <div className="min-w-0">
          <p className="text-sm text-slate-500">Health score</p>
          <h1 className="truncate text-2xl font-semibold">{project?.name || 'Deleted project'}</h1>
          <p className="mt-1 text-sm text-slate-400">Scanned {formatDate(scan.createdAt)}</p>
          {project?._id && (
            <Link
              to={`/projects/${project._id}`}
              className="mt-3 inline-block text-sm font-medium text-sky-400 transition hover:text-sky-300"
            >
              View project history →
            </Link>
          )}
          {!hasScore && (
            <p className="mt-3 text-sm text-slate-400">
              No package could be scored, so there is no overall score.
            </p>
          )}
        </div>
      </div>

      <dl className="mt-6 grid grid-cols-3 gap-3 sm:grid-cols-5 lg:grid-cols-9">
        {TILES.map(({ key, label }) => {
          const value = summary[key] ?? 0
          return (
            <div key={key} className="rounded-lg border border-slate-800 bg-slate-950 px-3 py-2">
              <dt className="text-xs text-slate-500">{label}</dt>
              <dd className={`text-lg font-semibold ${value === 0 ? 'text-slate-600' : 'text-slate-100'}`}>
                {value}
              </dd>
            </div>
          )
        })}
      </dl>
    </div>
  )
}
