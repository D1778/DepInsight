const Scan = require('../models/Scan');
const { ApiError } = require('../utils/ApiError');
const { runScan } = require('../services/scanService');

const OBJECT_ID_RE = /^[a-f\d]{24}$/i;

function assertObjectId(value, label = 'id') {
  if (typeof value !== 'string' || !OBJECT_ID_RE.test(value)) {
    throw new ApiError(400, 'INVALID_ID', `Invalid ${label}: ${value}`);
  }
}

async function createScan(req, res) {
  const { projectName, source, packageJson, repoUrl } = req.body;
  const scan = await runScan({ projectName, source, packageJson, repoUrl });
  res.status(201).json({ success: true, data: scan });
}

async function getScan(req, res) {
  assertObjectId(req.params.id);
  const scan = await Scan.findById(req.params.id).populate('project', 'name').lean();
  if (!scan) throw new ApiError(404, 'NOT_FOUND', 'Scan not found');
  res.json({ success: true, data: scan });
}

const pickState = (p) => ({
  status: p.status,
  packageScore: p.packageScore ?? null,
  currentVersion: p.currentVersion ?? null,
  latestVersion: p.latestVersion ?? null,
});

// `a` is the baseline, `b` the newer scan; packages are matched by name.
function comparePackages(aPackages, bPackages) {
  const aByName = new Map(aPackages.map((p) => [p.name, p]));
  const bByName = new Map(bPackages.map((p) => [p.name, p]));

  const fixed = [];
  const worse = [];
  const added = [];
  const removed = [];

  for (const [name, after] of bByName) {
    const before = aByName.get(name);
    if (!before) {
      added.push({ name, ...pickState(after) });
      continue;
    }
    const from = before.packageScore;
    const to = after.packageScore;
    if (from == null || to == null || from === to) continue; // unscored or unchanged
    const entry = { name, from: pickState(before), to: pickState(after) };
    (to > from ? fixed : worse).push(entry);
  }

  for (const [name, before] of aByName) {
    if (!bByName.has(name)) removed.push({ name, ...pickState(before) });
  }

  return { fixed, worse, added, removed };
}

async function compareScans(req, res) {
  const { a, b } = req.query;
  assertObjectId(a, 'a');
  assertObjectId(b, 'b');

  const [scanA, scanB] = await Promise.all([Scan.findById(a).lean(), Scan.findById(b).lean()]);
  if (!scanA) throw new ApiError(404, 'NOT_FOUND', `Scan not found: ${a}`);
  if (!scanB) throw new ApiError(404, 'NOT_FOUND', `Scan not found: ${b}`);

  if (String(scanA.project) !== String(scanB.project)) {
    throw new ApiError(400, 'DIFFERENT_PROJECTS', 'Both scans must belong to the same project');
  }

  const summarize = (s) => ({ id: s._id, score: s.score, grade: s.grade, createdAt: s.createdAt });
  const scoreChange = scanA.score == null || scanB.score == null ? null : scanB.score - scanA.score;

  res.json({
    success: true,
    data: {
      project: scanA.project,
      a: summarize(scanA),
      b: summarize(scanB),
      scoreChange,
      ...comparePackages(scanA.packages || [], scanB.packages || []),
    },
  });
}

module.exports = { createScan, getScan, compareScans, assertObjectId };
