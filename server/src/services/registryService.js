const axios = require('axios');
const RegistryCache = require('../models/RegistryCache');

const REGISTRY_URL = 'https://registry.npmjs.org';
const TIMEOUT_MS = 8000;
const BATCH_SIZE = 8;

// "@scope/pkg" -> "@scope%2Fpkg"; the leading "@" stays literal.
function encodePackageName(name) {
  return name.startsWith('@')
    ? `@${encodeURIComponent(name.slice(1))}`
    : encodeURIComponent(name);
}

function isRetryable(err) {
  if (err.code === 'ECONNABORTED' || err.code === 'ETIMEDOUT') return true;
  const status = err.response && err.response.status;
  return status >= 500 && status < 600;
}

// One request, retried once on a timeout or 5xx.
async function fetchRegistryDoc(name) {
  const url = `${REGISTRY_URL}/${encodePackageName(name)}`;
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await axios.get(url, { timeout: TIMEOUT_MS });
      return res.data;
    } catch (err) {
      if (attempt < 2 && isRetryable(err)) continue;
      throw err;
    }
  }
}

function extractLicense(doc, latest) {
  let license = doc.license;
  if (license == null && latest && doc.versions && doc.versions[latest]) {
    license = doc.versions[latest].license;
  }
  if (license && typeof license === 'object') license = license.type;
  return typeof license === 'string' && license ? license : null;
}

// Reduce a multi-MB registry document to just what the scanner needs.
function reduceDoc(doc) {
  const versionDocs = doc.versions || {};
  const versions = Object.keys(versionDocs);
  const latest = (doc['dist-tags'] && doc['dist-tags'].latest) || null;

  const time = {};
  const rawTime = doc.time || {};
  for (const v of versions) {
    if (rawTime[v]) time[v] = rawTime[v];
  }

  const deprecated = {};
  for (const v of versions) {
    const msg = versionDocs[v] && versionDocs[v].deprecated;
    if (msg) deprecated[v] = typeof msg === 'string' ? msg : String(msg);
  }

  return { versions, latest, time, deprecated, license: extractLicense(doc, latest) };
}

async function readCache(name) {
  try {
    const hit = await RegistryCache.findOne({ name }).lean();
    return hit ? hit.data : null;
  } catch (err) {
    console.error(`Registry cache read failed for ${name}:`, err.message);
    return null;
  }
}

async function writeCache(name, data) {
  try {
    await RegistryCache.findOneAndUpdate(
      { name },
      { name, data, fetchedAt: new Date() },
      { upsert: true, setDefaultsOnInsert: true }
    );
  } catch (err) {
    // A cache failure must never fail the lookup itself.
    console.error(`Registry cache write failed for ${name}:`, err.message);
  }
}

async function getPackageInfo(name) {
  const cached = await readCache(name);
  if (cached) return cached;

  let doc;
  try {
    doc = await fetchRegistryDoc(name);
  } catch (err) {
    if (err.response && err.response.status === 404) return { notFound: true };
    throw err;
  }

  const info = reduceDoc(doc);
  await writeCache(name, info);
  return info;
}

async function getManyPackages(names) {
  const result = new Map();
  const unique = [...new Set(names)];

  for (let i = 0; i < unique.length; i += BATCH_SIZE) {
    const batch = unique.slice(i, i + BATCH_SIZE);
    const settled = await Promise.all(
      batch.map(async (name) => {
        try {
          return [name, await getPackageInfo(name)];
        } catch {
          return [name, { error: true }];
        }
      })
    );
    for (const [name, info] of settled) result.set(name, info);
  }

  return result;
}

module.exports = { getPackageInfo, getManyPackages };
