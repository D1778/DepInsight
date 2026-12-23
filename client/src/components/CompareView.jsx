import { useCallback } from 'react'
import { compareScans } from '../api/scans'
import useApi from '../hooks/useApi'
import { formatDate, STATUS_LABELS } from '../utils/scan'
import ErrorBox from './ErrorBox'
import GradeBadge from './GradeBadge'
import Loader from './Loader'

const describe = (state) => {
  const label = STATUS_LABELS[state.status] || state.status
  return state.packageScore === null || state.packageScore === undefined
    ? label
    : `${label} (${state.packageScore})`
}

function Section({ title, tone, items, render }) {
  return (
    <div className="rounded-lg border border-slate-800 bg-slate-950 p-4">
      <h3 className={`text-sm font-semibold ${tone}`}>
        {title} <span className="text-slate-500">({items.length})</span>
      </h3>
      {items.length === 0 ? (
        <p className="mt-2 text-sm text-slate-600">None</p>
      ) : (
        <ul className="mt-2 space-y-1.5 text-sm">
          {items.map((item) => (
            <li key={item.name} className="flex flex-wrap items-baseline gap-x-2">
              <span className="font-mono text-slate-100">{item.name}</span>
              <span className="text-xs text-slate-400">{render(item)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

// `a` is the older scan (baseline), `b` the newer one.
export default function CompareView({ a, b, onClose }) {
  const fetcher = useCallback(() => compareScans(a, b), [a, b])
  const { status, data, error, reload } = useApi(fetcher)

  return (
    <section className="rounded-xl border border-slate-800 bg-slate-900/60 p-6">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Comparison</h2>
        <button
          type="button"
          onClick={onClose}
          className="text-sm text-slate-400 transition hover:text-slate-100"
        >
          Close
        </button>
      </div>

      {status === 'loading' && <Loader label="Comparing scans…" />}
      {status === 'error' && (
        <div className="mt-4">
          <ErrorBox error={error} onRetry={reload} />
        </div>
      )}

      {status === 'ready' && <CompareResult data={data} />}
    </section>
  )
}

function CompareResult({ data }) {
  const { scoreChange } = data
  const changeText =
    scoreChange === null ? 'n/a' : `${scoreChange > 0 ? '+' : ''}${scoreChange}`
  const changeTone =
    scoreChange === null || scoreChange === 0
      ? 'text-slate-300'
      : scoreChange > 0
        ? 'text-emerald-400'
        : 'text-red-400'

  return (
    <div className="mt-4 space-y-4">
      <div className="flex flex-wrap items-center gap-6 rounded-lg border border-slate-800 bg-slate-950 p-4">
        <div>
          <p className="text-xs text-slate-500">Before · {formatDate(data.a.createdAt)}</p>
          <GradeBadge score={data.a.score} grade={data.a.grade} />
        </div>
        <span className="text-slate-600" aria-hidden="true">
          →
        </span>
        <div>
          <p className="text-xs text-slate-500">After · {formatDate(data.b.createdAt)}</p>
          <GradeBadge score={data.b.score} grade={data.b.grade} />
        </div>
        <div className="ml-auto text-right">
          <p className="text-xs text-slate-500">Score change</p>
          <p className={`text-2xl font-bold ${changeTone}`}>{changeText}</p>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Section
          title="Fixed"
          tone="text-emerald-400"
          items={data.fixed}
          render={(p) => `${describe(p.from)} → ${describe(p.to)}`}
        />
        <Section
          title="Got worse"
          tone="text-red-400"
          items={data.worse}
          render={(p) => `${describe(p.from)} → ${describe(p.to)}`}
        />
        <Section
          title="Added"
          tone="text-sky-400"
          items={data.added}
          render={(p) => describe(p)}
        />
        <Section
          title="Removed"
          tone="text-slate-400"
          items={data.removed}
          render={(p) => describe(p)}
        />
      </div>
    </div>
  )
}
