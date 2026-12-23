const Project = require('../models/Project');
const Scan = require('../models/Scan');
const { parsePackageJson } = require('./parserService');
const { getManyPackages } = require('./registryService');
const { analyzePackage } = require('./analyzerService');
const { fetchPackageJsonFromRepo } = require('./githubService');
const { packageScore, projectScore, grade, buildSummary } = require('./scoreService');

// Names are unique per owner and compared case-insensitively, so the lookup must use
// the same collation as the (owner, name) index.
const findByName = (owner, name) =>
  Project.findOne({ owner, name }).collation(Project.nameCollation);

async function findOrCreateProject({ owner, projectName, source, repoUrl }) {
  const name = projectName.trim();
  const fields = { source, ...(repoUrl ? { repoUrl } : {}) };

  let project = await findByName(owner, name);
  if (!project) {
    try {
      project = await Project.create({ owner, name, ...fields });
      return project;
    } catch (err) {
      if (err.code !== 11000) throw err;
      // Lost a race with a concurrent scan of the same project: use theirs.
      project = await findByName(owner, name);
    }
  }

  project.set(fields);
  return project;
}

async function runScan({ owner, projectName, source, packageJson, repoUrl }) {
  const input = source === 'github' ? await fetchPackageJsonFromRepo(repoUrl) : packageJson;
  const packages = parsePackageJson(input);

  // Unsupported ranges (git, file:, "*", ...) are never looked up in the registry.
  const lookups = await getManyPackages(packages.filter((p) => p.supported).map((p) => p.name));

  const results = packages.map((pkg) => {
    // `note` is analyzer-only: the Scan schema has no field for it.
    const { note, ...analyzed } = analyzePackage(pkg, lookups.get(pkg.name));
    return { ...analyzed, packageScore: packageScore(analyzed) };
  });

  const score = projectScore(results);
  const project = await findOrCreateProject({ owner, projectName, source, repoUrl });

  const scan = await Scan.create({
    project: project._id,
    score,
    grade: grade(score),
    summary: buildSummary(results),
    packages: results,
  });

  // `undefined` clears a previous value when this scan had nothing scorable.
  project.latestScore = score ?? undefined;
  project.latestGrade = grade(score) ?? undefined;
  await project.save();

  return scan;
}

// A scan with its project ({ _id, name }), or null if it does not exist or its project
// belongs to someone else. Callers answer 404 for both, so ownership is never revealed.
async function findOwnedScan(owner, scanId) {
  const scan = await Scan.findById(scanId).lean();
  if (!scan) return null;

  const project = await Project.findOne({ _id: scan.project, owner }).select('name').lean();
  if (!project) return null;

  return { ...scan, project };
}

module.exports = { runScan, findOwnedScan };
