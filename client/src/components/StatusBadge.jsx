import { STATUS_LABELS } from '../utils/scan'

const STYLES = {
  upToDate: 'bg-emerald-500/10 text-emerald-400 ring-emerald-500/30',
  patch: 'bg-sky-500/10 text-sky-400 ring-sky-500/30',
  minor: 'bg-yellow-500/10 text-yellow-400 ring-yellow-500/30',
  major: 'bg-orange-500/10 text-orange-400 ring-orange-500/30',
  deprecated: 'bg-red-500/10 text-red-400 ring-red-500/30',
  notFound: 'bg-slate-500/10 text-slate-400 ring-slate-500/30',
  skipped: 'bg-slate-500/10 text-slate-400 ring-slate-500/30',
}

export default function StatusBadge({ status }) {
  const style = STYLES[status] || STYLES.skipped
  return (
    <span
      className={`inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${style}`}
    >
      {STATUS_LABELS[status] || status}
    </span>
  )
}
