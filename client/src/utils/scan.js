// Worst first: used to sort packages by how urgently they need attention.
export const STATUS_ORDER = ['deprecated', 'major', 'minor', 'patch', 'notFound', 'skipped', 'upToDate']

export const STATUS_LABELS = {
  upToDate: 'Up to date',
  patch: 'Patch behind',
  minor: 'Minor behind',
  major: 'Major behind',
  deprecated: 'Deprecated',
  notFound: 'Not found',
  skipped: 'Skipped',
}

export const statusSeverity = (status) => {
  const i = STATUS_ORDER.indexOf(status)
  return i === -1 ? STATUS_ORDER.length : i
}

// Compares plain x.y.z versions (the backend only sends stable releases here).
// Returns <0, 0 or >0. Returns 0 if either side is missing or unparseable.
export function compareVersions(a, b) {
  const parse = (v) => {
    const m = /^(\d+)\.(\d+)\.(\d+)/.exec(v || '')
    return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null
  }
  const pa = parse(a)
  const pb = parse(b)
  if (!pa || !pb) return 0
  for (let i = 0; i < 3; i++) {
    if (pa[i] !== pb[i]) return pa[i] - pb[i]
  }
  return 0
}

export const hasSafeUpgrade = (pkg) =>
  Boolean(pkg.safeVersion && pkg.currentVersion) &&
  compareVersions(pkg.safeVersion, pkg.currentVersion) > 0

export const hasLatestUpgrade = (pkg) =>
  Boolean(pkg.latestVersion && pkg.currentVersion) &&
  compareVersions(pkg.latestVersion, pkg.currentVersion) > 0

export const installCommand = (pkgs) =>
  pkgs.map((p) => `${p.name}@${p.safeVersion}`).join(' ')

// One pasteable command for every safe upgrade. devDependencies get -D so npm
// does not move them into "dependencies"; a mix becomes two chained installs.
export function buildSafeUpgradeCommand(packages) {
  const upgradable = packages.filter(hasSafeUpgrade)
  const deps = upgradable.filter((p) => p.type !== 'devDependency')
  const devDeps = upgradable.filter((p) => p.type === 'devDependency')

  const parts = []
  if (deps.length) parts.push(`npm install ${installCommand(deps)}`)
  if (devDeps.length) parts.push(`npm install -D ${installCommand(devDeps)}`)
  return { command: parts.join(' && '), count: upgradable.length }
}

export const GRADE_STYLES = {
  A: { text: 'text-emerald-400', ring: 'border-emerald-500/40' },
  B: { text: 'text-lime-400', ring: 'border-lime-500/40' },
  C: { text: 'text-yellow-400', ring: 'border-yellow-500/40' },
  D: { text: 'text-orange-400', ring: 'border-orange-500/40' },
  E: { text: 'text-orange-500', ring: 'border-orange-600/40' },
  F: { text: 'text-red-400', ring: 'border-red-500/40' },
}

export const NO_GRADE_STYLE = { text: 'text-slate-500', ring: 'border-slate-700' }

const DAY_MS = 24 * 60 * 60 * 1000

export function yearsAgo(dateString, now = new Date()) {
  const time = new Date(dateString).getTime()
  if (Number.isNaN(time)) return null
  return Math.max(0, Math.floor((now.getTime() - time) / (365.25 * DAY_MS)))
}

export function formatYearsAgo(dateString) {
  const years = yearsAgo(dateString)
  if (years === null) return 'a long time ago'
  if (years < 1) return 'less than a year ago'
  return `${years} year${years === 1 ? '' : 's'} ago`
}

export function formatDate(dateString) {
  const date = new Date(dateString)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
}
