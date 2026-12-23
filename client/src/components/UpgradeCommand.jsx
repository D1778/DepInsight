import { hasLatestUpgrade, hasSafeUpgrade } from '../utils/scan'
import CopyButton from './CopyButton'

export default function UpgradeCommand({ pkg }) {
  const showSafe = hasSafeUpgrade(pkg)
  const showLatest = pkg.isBreaking && hasLatestUpgrade(pkg)
  if (!showSafe && !showLatest) return <span className="text-slate-600">—</span>

  const flag = pkg.type === 'devDependency' ? ' -D' : ''
  const safeCommand = `npm install${flag} ${pkg.name}@${pkg.safeVersion}`
  const latestCommand = `npm install${flag} ${pkg.name}@latest`

  return (
    <div className="space-y-2">
      {showSafe && (
        <div>
          <p className="text-xs text-slate-500">Safe:</p>
          <div className="flex items-center gap-2">
            <code className="rounded bg-slate-950 px-1.5 py-0.5 font-mono text-xs text-emerald-300">
              {safeCommand}
            </code>
            <CopyButton text={safeCommand} />
          </div>
        </div>
      )}
      {showLatest && (
        <div>
          <p className="text-xs text-amber-400">Latest — may break:</p>
          <div className="flex items-center gap-2">
            <code className="rounded bg-slate-950 px-1.5 py-0.5 font-mono text-xs text-amber-300">
              {latestCommand}
            </code>
            <CopyButton text={latestCommand} />
          </div>
        </div>
      )}
    </div>
  )
}
