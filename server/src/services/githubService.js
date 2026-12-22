const axios = require('axios');
const { ApiError } = require('../utils/ApiError');

const TIMEOUT_MS = 8000;
const MAX_BYTES = 1024 * 1024; // matches the 1mb JSON body limit

// https://github.com/<owner>/<repo>, optionally followed by ".git" and/or "/"
const REPO_URL_RE =
  /^https:\/\/github\.com\/([A-Za-z0-9](?:[A-Za-z0-9-]{0,38}))\/([A-Za-z0-9._-]+?)(?:\.git)?\/?$/;

function parseRepoUrl(repoUrl) {
  const match = typeof repoUrl === 'string' ? REPO_URL_RE.exec(repoUrl.trim()) : null;
  if (!match || match[2] === '.' || match[2] === '..') {
    throw new ApiError(
      400,
      'INVALID_REPO_URL',
      'repoUrl must look like https://github.com/<owner>/<repo>'
    );
  }
  return { owner: match[1], repo: match[2] };
}

// Returns the raw package.json text; the parser reports invalid JSON itself.
async function fetchPackageJsonFromRepo(repoUrl) {
  const { owner, repo } = parseRepoUrl(repoUrl);
  const url = `https://raw.githubusercontent.com/${owner}/${repo}/HEAD/package.json`;

  try {
    const res = await axios.get(url, {
      timeout: TIMEOUT_MS,
      responseType: 'text',
      transformResponse: (data) => data, // keep as text, do not auto-parse
      maxContentLength: MAX_BYTES,
    });
    return res.data;
  } catch (err) {
    if (err.response && err.response.status === 404) {
      throw new ApiError(
        404,
        'PACKAGE_JSON_NOT_FOUND',
        'No package.json found at the repository root (the repo may be private or missing)'
      );
    }
    throw new ApiError(502, 'GITHUB_FETCH_FAILED', 'Could not fetch package.json from GitHub');
  }
}

module.exports = { fetchPackageJsonFromRepo };
