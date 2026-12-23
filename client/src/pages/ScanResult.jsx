import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { getScan } from '../api/scans'
import AbandonedAlert from '../components/AbandonedAlert'
import CopyButton from '../components/CopyButton'
import ErrorBox from '../components/ErrorBox'
import Loader from '../components/Loader'
import PackageTable from '../components/PackageTable'
import ScoreCard from '../components/ScoreCard'
import { buildSafeUpgradeCommand } from '../utils/scan'

function ScanView({ id }) {
  const [state, setState] = useState({ status: 'loading', scan: null, error: null })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    getScan(id).then(
      (scan) => !cancelled && setState({ status: 'ready', scan, error: null }),
      (error) => !cancelled && setState({ status: 'error', scan: null, error }),
    )
    return () => {
      cancelled = true
    }
  }, [id, attempt])

  function retry() {
    setState({ status: 'loading', scan: null, error: null })
    setAttempt((n) => n + 1)
  }

  if (state.status === 'loading') return <Loader label="Loading scan…" />

  if (state.status === 'error') {
    const notFound = state.error.code === 'NOT_FOUND'
    return (
      <div className="mx-auto max-w-xl space-y-4">
        <ErrorBox error={state.error} onRetry={notFound ? undefined : retry} />
        <Link to="/" className="inline-block text-sm font-medium text-sky-400 hover:text-sky-300">
          ← Start a new scan
        </Link>
      </div>
    )
  }

  const { scan } = state
  const packages = scan.packages || []
  const { command, count } = buildSafeUpgradeCommand(packages)

  return (
    <div className="space-y-6">
      <ScoreCard scan={scan} />
      <AbandonedAlert packages={packages} />

      {packages.length === 0 ? (
        <div className="rounded-lg border border-slate-800 py-12 text-center text-slate-500">
          This scan has no packages.
        </div>
      ) : (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold">Packages</h2>
            {count > 0 ? (
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-500">
                  {count} safe upgrade{count === 1 ? '' : 's'}
                </span>
                <CopyButton
                  text={command}
                  label="Copy all safe upgrades"
                  className="!border-sky-600 !px-3 !py-1 !text-sky-300 hover:!bg-sky-950"
                />
              </div>
            ) : (
              <span className="text-xs text-slate-500">No safe upgrades available</span>
            )}
          </div>
          <PackageTable packages={packages} />
        </section>
      )}
    </div>
  )
}

export default function ScanResult() {
  const { id } = useParams()
  // Keyed by id so navigating between scans starts from a clean loading state.
  return <ScanView key={id} id={id} />
}
