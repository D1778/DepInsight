import { GRADE_STYLES, NO_GRADE_STYLE } from '../utils/scan'

export default function GradeBadge({ grade, score }) {
  const style = (grade && GRADE_STYLES[grade]) || NO_GRADE_STYLE
  const hasScore = score !== null && score !== undefined

  return (
    <span className={`inline-flex items-baseline gap-1.5 font-semibold ${style.text}`}>
      <span className="text-xl">{hasScore ? score : '—'}</span>
      <span className="text-sm">{grade || ''}</span>
    </span>
  )
}
