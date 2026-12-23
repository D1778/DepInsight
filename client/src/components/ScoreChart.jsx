import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

const shortDate = (iso) =>
  new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })

const fullDate = (iso) =>
  new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })

// `scans` come newest first from the API; the chart reads oldest to newest.
export default function ScoreChart({ scans }) {
  const data = [...scans]
    .reverse()
    .map((s, i) => ({ index: i, createdAt: s.createdAt, score: s.score, grade: s.grade }))

  return (
    <div className="h-64 w-full rounded-xl border border-slate-800 bg-slate-900/60 p-4">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 16, bottom: 0, left: -16 }}>
          <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" />
          <XAxis
            dataKey="createdAt"
            tickFormatter={shortDate}
            stroke="#64748b"
            tick={{ fontSize: 12 }}
          />
          <YAxis domain={[0, 100]} stroke="#64748b" tick={{ fontSize: 12 }} />
          <Tooltip
            contentStyle={{ background: '#0f172a', border: '1px solid #334155', borderRadius: 8 }}
            labelStyle={{ color: '#94a3b8' }}
            labelFormatter={fullDate}
            formatter={(value, _name, item) => [
              `${value}${item.payload.grade ? ` (${item.payload.grade})` : ''}`,
              'Score',
            ]}
          />
          <Line
            type="monotone"
            dataKey="score"
            stroke="#38bdf8"
            strokeWidth={2}
            dot={{ r: 4, fill: '#38bdf8' }}
            activeDot={{ r: 6 }}
            connectNulls
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}
