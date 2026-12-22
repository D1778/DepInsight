const STATUS_SCORES = {
  upToDate: 100,
  patch: 90,
  minor: 75,
  major: 40,
  deprecated: 0,
};

const ABANDONED_PENALTY = 10;
const WEIGHTS = { dependency: 1, devDependency: 0.5 };

function packageScore(result) {
  const base = STATUS_SCORES[result.status];
  if (base === undefined) return null; // skipped / notFound
  const penalty = result.activity === 'abandoned' ? ABANDONED_PENALTY : 0;
  return Math.max(0, base - penalty);
}

function projectScore(results) {
  let weightedSum = 0;
  let totalWeight = 0;

  for (const r of results) {
    if (r.packageScore === null || r.packageScore === undefined) continue;
    const weight = WEIGHTS[r.type] ?? WEIGHTS.dependency;
    weightedSum += r.packageScore * weight;
    totalWeight += weight;
  }

  if (totalWeight === 0) return null;
  return Math.round(weightedSum / totalWeight);
}

function grade(score) {
  if (score === null || score === undefined) return null;
  if (score >= 90) return 'A';
  if (score >= 75) return 'B';
  if (score >= 60) return 'C';
  if (score >= 40) return 'D';
  return 'F';
}

function buildSummary(results) {
  const summary = {
    total: results.length,
    upToDate: 0,
    patch: 0,
    minor: 0,
    major: 0,
    deprecated: 0,
    abandoned: 0,
    notFound: 0,
    skipped: 0,
  };

  for (const r of results) {
    if (Object.hasOwn(summary, r.status) && r.status !== 'total') summary[r.status] += 1;
    if (r.activity === 'abandoned') summary.abandoned += 1;
  }

  return summary;
}

module.exports = { packageScore, projectScore, grade, buildSummary };
