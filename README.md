# DepInsight

Analyse a Node.js project's `package.json` and see which dependencies are outdated, deprecated, abandoned or risky to license, with a health score, a grade and ready-to-run upgrade commands.

- **Live app:** [https://depinsight.vercel.app](https://depinsight.vercel.app)
- **Backend health:** [https://depinsight.onrender.com/api/health](https://depinsight.onrender.com/api/health)

> **Note:** the backend runs on Render's free tier, so the first request after a period of inactivity can take about 50 seconds while the service wakes up.

Create an account on the live app to try it; each user only sees their own projects.

## The problem it solves

A typical Node.js project has dozens of dependencies, and nobody checks them one by one. `npm outdated` shows version gaps but not whether a package is deprecated, whether it has been abandoned for years, whether its license needs a look, or which upgrade is safe and which one may break your code. DepInsight checks every dependency against the npm registry in one scan and turns the result into a single score and a list of concrete next steps. Scans are saved per project, so you can watch the score change over time.

## Features

**Core**
- Email/password login with JWT; each user only sees their own projects and scans.
- Scan a `package.json` by pasting it, uploading a `.json` file (up to 1MB) or giving a public GitHub repository URL.
- Version status per package: up to date, patch behind, minor behind, major behind or deprecated.
- Overall health score (0-100) and a grade from A to F.
- Scan history per project, with a score-over-time chart.

**Extras**
- **Abandoned warning:** packages whose latest release is more than 2 years old are listed in a warning box with how long ago they were last published.
- **Smart upgrades:** a *safe* upgrade (stays within the current major, so it should not break anything) and the *latest* version, flagged "may break" when it crosses a major version. Each has a copy button, and "Copy all safe upgrades" builds one command.
- **License check:** GPL, AGPL and LGPL licenses are flagged for review; missing licenses are shown as unknown.
- **Registry cache:** reduced registry data is cached in MongoDB for 6 hours, so repeat scans are fast and the cache survives restarts.
- **Compare scans:** pick two scans of a project and see the score change and which packages were fixed, got worse, were added or were removed.

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 19, Vite, Tailwind CSS v4, React Router, Axios, Recharts |
| Backend | Node.js, Express 5, Mongoose, Axios, semver, express-rate-limit, bcryptjs, jsonwebtoken |
| Database | MongoDB (Atlas in production) |
| Testing | Jest, Supertest, mongodb-memory-server |
| Hosting | Vercel (frontend), Render (backend), MongoDB Atlas (database) |

## Architecture

```mermaid
flowchart LR
    UI["React app (Vite)"] -->|"HTTP /api + Bearer token"| R["Express routes"]
    subgraph Server["Express server"]
        R --> A["requireAuth (JWT)"]
        A --> C["Controllers"]
        C --> S["Services"]
    end
    S -->|"users, projects, scans, registry cache"| DB[("MongoDB")]
    S -->|"package metadata"| NPM["npm registry"]
    S -->|"package.json"| GH["GitHub raw files"]
```

`requireAuth` runs on every `/api/scans` and `/api/projects` route and on `GET /api/auth/me`; registering and logging in are the only public routes besides the health check. Controllers stay thin, business logic lives in services, every async route is wrapped in `asyncHandler`, errors are thrown as `ApiError` and handled by one central error handler.

Responses always have one of two shapes:

```json
{ "success": true, "data": { } }
{ "success": false, "error": { "code": "NOT_FOUND", "message": "Scan not found" } }
```

### Folder structure

```
DepInsight/
├── client/
│   ├── src/
│   │   ├── api/          axios instance and API functions
│   │   ├── components/   ScoreCard, PackageTable, StatusBadge, UpgradeCommand, ProtectedRoute, ...
│   │   ├── context/      AuthContext (token and user, session restore)
│   │   ├── hooks/        useApi, useAuth
│   │   ├── pages/        Login, Register, NewScan, ScanResult, Projects, ProjectHistory, NotFound
│   │   └── utils/        formatting and upgrade-command helpers
│   └── vercel.json       rewrites all routes to index.html
├── server/
│   ├── src/
│   │   ├── config/       database connection
│   │   ├── controllers/  auth, scan and project handlers
│   │   ├── middleware/   requireAuth, validation, rate limiters, error handling
│   │   ├── models/       User, Project, Scan, RegistryCache
│   │   ├── routes/
│   │   ├── services/     auth, parser, registry, analyzer, score, GitHub, scan pipeline
│   │   └── utils/        ApiError, asyncHandler, objectId
│   ├── tests/            unit/ and api/
│   └── postman/          Postman collection
├── screenshots/
└── CODE0_LOG.md
```

## How the analysis works

**Version status.** For each dependency the "current" version is the lowest version the declared range allows (for example `^4.18.0` means 4.18.0). It is compared with the latest stable release from the registry using [semver](https://semver.org). Prerelease versions are ignored.

| Status | Meaning |
|---|---|
| `upToDate` | Current is the latest version |
| `patch` / `minor` / `major` | How far behind the latest release is |
| `deprecated` | The current version carries a deprecation message on the registry |
| `notFound` | The package was not found (or the lookup failed) |
| `skipped` | The range cannot be checked: `*`, `latest`, git, `file:`, URLs, `workspace:` |

**Safe vs latest upgrade.** The *safe* version is the highest stable release that satisfies `^current`, so it stays inside the current major (for `0.x` packages it stays inside the current minor). The *latest* version is the registry's latest stable release, and it is marked as breaking when its major version is higher than the current one.

**Abandoned rule.** The age of the latest version's publish date decides the activity:

| Age | Activity |
|---|---|
| under 1 year | active |
| 1 to 2 years | inactive |
| over 2 years | abandoned |
| no publish date | unknown |

**License rule.** A license containing `GPL` (GPL, AGPL, LGPL) is `review`, a missing license is `unknown`, and anything else is `none`.

**Scoring.**

| Status | Package score |
|---|---|
| upToDate | 100 |
| patch | 90 |
| minor | 75 |
| major | 40 |
| deprecated | 0 |

An abandoned package loses 10 points (never below 0). `notFound` and `skipped` packages are not scored. The project score is the weighted average of the package scores, rounded, where a dependency has weight 1 and a devDependency has weight 0.5:

```
score = round( Σ(packageScore × weight) / Σ(weight) )
```

| Grade | Score |
|---|---|
| A | 90 and above |
| B | 75 to 89 |
| C | 60 to 74 |
| D | 40 to 59 |
| F | below 40 |

## API endpoints

Base path: `/api`

| Method | Endpoint | Description |
|---|---|---|
| GET | `/health` | Health check, returns `{ status: "ok" }` |
| POST | `/auth/register` | Create an account. Body: `name` (2-50 characters), `email`, `password` (at least 8 characters). Returns `201` with `{ token, user: { id, name, email } }` |
| POST | `/auth/login` | Log in. Body: `email`, `password`. Returns `{ token, user: { id, name, email } }` |
| GET | `/auth/me` | The logged-in user, `{ user: { id, name, email } }` |
| POST | `/scans` | Run a scan. Body: `projectName`, `source` (`paste`, `upload` or `github`), and `packageJson` (string or object) or `repoUrl`. Returns `201` with the scan |
| GET | `/scans/:id` | Get one scan with its packages |
| GET | `/scans/compare?a=<id>&b=<id>` | Compare two scans of the same project (`a` is the baseline) |
| GET | `/projects` | List projects, most recently scanned first |
| GET | `/projects/:id/scans` | Scan history of a project, newest first |
| DELETE | `/projects/:id` | Delete a project and all of its scans |

All `/scans` and `/projects` routes, and `/auth/me`, need the header `Authorization: Bearer <token>` (the token from register or login). Without a valid token they return `401` with the code `UNAUTHORIZED`. Wrong credentials return `401 INVALID_CREDENTIALS`, an email that is already registered returns `409 EMAIL_TAKEN`, and invalid input returns `400 VALIDATION_ERROR`. Scans, projects and history that belong to another user return `404 NOT_FOUND`.

Limits: a scan accepts at most 150 packages, the request body is limited to 1MB, `POST /scans` is rate limited to 20 requests per 15 minutes per IP, and `POST /auth/register` and `POST /auth/login` share a limit of 10 requests per 15 minutes per IP. A Postman collection is in `server/postman/`.

## Security

- **Passwords:** hashed with bcrypt (bcryptjs, 10 rounds). Plain passwords are never stored or returned, and the password hash is never included in a response.
- **Tokens:** a JWT is signed with `JWT_SECRET` and expires after 7 days by default (`JWT_EXPIRES_IN`). The secret only lives on the server, and the server refuses to start without it.
- **Wrong email or wrong password** return the same `401 INVALID_CREDENTIALS` message, so a login attempt does not reveal which accounts exist.
- **Data isolation:** every query is scoped to the logged-in user. Another user's projects and scans return `404` (not `403`), so the response does not reveal that the data exists. Two users can each have a project with the same name; within one account, names are compared case-insensitively.
- **Rate limiting:** login and register are limited to 10 requests per 15 minutes per IP, and scan creation to 20 per 15 minutes per IP.
- **Trade-off:** the frontend keeps the token in `localStorage` for simplicity. An httpOnly cookie would be safer against XSS and is listed under future work.

## Setup and installation

**Prerequisites**
- Node.js 18 or newer
- A MongoDB database: a local instance or a free MongoDB Atlas cluster

```bash
git clone <your-repo-url>
cd DepInsight
cd server && npm install
cd ../client && npm install
```

**Server environment** (`server/.env`, copy from `server/.env.example`)

| Variable | Description |
|---|---|
| `PORT` | Port to listen on (default `5000`) |
| `MONGODB_URI` | MongoDB connection string |
| `CLIENT_URL` | Allowed frontend origin; a comma-separated list is accepted |
| `NODE_ENV` | `development` or `production` (production hides stack traces) |
| `JWT_SECRET` | Secret used to sign login tokens. Required: the server exits at startup without it |
| `JWT_EXPIRES_IN` | How long a token stays valid, for example `7d` (the default) |

Generate a secret with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

**Client environment** (`client/.env`, copy from `client/.env.example`)

| Variable | Description |
|---|---|
| `VITE_API_URL` | Backend API URL (default `http://localhost:5000/api`) |

## Running locally

```bash
# terminal 1: backend on http://localhost:5000
cd server
npm run dev

# terminal 2: frontend on http://localhost:5173
cd client
npm run dev
```

Open http://localhost:5173, create an account on the Register page, then start a scan. Use `npm start` in `server/` to run the backend without nodemon, and `npm run build` in `client/` for a production build.

## Testing

The backend has 166 Jest tests in 7 suites:

- **Unit tests (no network, fake registry data):** version status (up to date, patch, minor, major, deprecated), safe upgrades including `0.x` packages, prerelease handling, abandoned detection against a fixed date, license risk, skipped ranges, the weighted project score, grade boundaries (89 gives B, 90 gives A), and parser errors (`INVALID_JSON`, `NO_DEPENDENCIES`, `TOO_MANY_PACKAGES`).
- **API tests (Supertest and an in-memory MongoDB):** every request is made as a user who registered and logged in through the API. They cover creating a scan and the response shape, validation errors, invalid and missing ids, scan history, and project deletion. The registry service is mocked, so no test makes a network call.
- **Auth tests:** register (the password hash never appears in a response), duplicate emails, validation errors, login, the same `401` for a wrong password and an unknown email, `/auth/me`, rejected tokens (missing, malformed, wrong secret, expired, deleted user), and `401` on every scan and project route without a token. A separate test uses the real rate limiter to check that the 11th login or register request in a window returns `429`.
- **Ownership tests (two users):** user B gets `404` for user A's scan, scan history, project deletion and for comparing A's scans; B's project list contains only B's projects; two users can each have the same project name; names are matched case-insensitively within one account.

```bash
cd server
npm test
```

The API tests replace the rate limiters with pass-throughs, except the dedicated rate-limit test. `npm test` and `npx jest` both work. The test setup (`jest.config.js` and `tests/setupEnv.js`) sets the JWT test secret, and the API tests connect to the in-memory database through `tests/helpers/db.js`. The first run downloads a MongoDB binary for the in-memory server, so it needs internet access.

## Screenshots

**New Scan:** paste, upload or GitHub input with a project name and a "Try sample" button.

![New Scan page](screenshots/new-scan.png)

**Scan result:** score, grade, summary counts, and a filterable package table with upgrade commands.

![Scan result page](screenshots/scan-result.png)

**Abandoned alert:** packages whose latest release is over 2 years old are listed with how long ago they were published.

![Abandoned packages alert](screenshots/abandoned-alert.png)

**Projects:** every scanned project with its latest score, grade and last scan date.

![Projects page](screenshots/projects.png)

**History and compare:** score over time, and a comparison of two scans showing what was fixed, got worse, added and removed.

![Project history and scan comparison](screenshots/history-compare.png)

**Tests passing:** the backend test suites run with `npm test`.

![Tests passing](screenshots/tests-passing.png)

## AI development experience with Code0

DepInsight was built with Code0, an AI coding agent that runs inside VS Code. I used it to confirm the architecture rules before any code was written, then to build the backend and frontend in small reviewed steps, write the tests, review the whole repository for bugs and make fixes. I checked its output myself against the rules I had set (scoring, caching, error shapes) and corrected its defaults where they did not match my design. The full record of each activity, what I verified and what I changed is in [CODE0_LOG.md](CODE0_LOG.md).

### Specific tasks where I used Code0

**1. Architecture and project rules**
- **How it helped:** Before writing code, Code0 confirmed my layering and response rules and asked 8 clarifying questions, then built the Express base in that structure.
- **What I verified:** I checked its proposed defaults against my design and corrected native fetch + in-memory cache → axios + MongoDB TTL cache, and `MONGO_URI` → `MONGODB_URI`. Tested `/api/health` (200) and an unknown route (404 in the error format).
- **Outcome:** A consistent base that every later feature followed.

**2. npm registry service with caching**
- **How it helped:** Built the registry lookup with scoped-name encoding, retry, batching and data reduction.
- **What I verified:** A batch of 10 packages took 3212 ms cold and 457 ms cached. Scoped packages and non-existent packages were handled correctly. Checked in Atlas that only the needed fields are stored.
- **Outcome:** Repeat scans are about 7× faster and the database stays small.

**3. Analyzer and scoring logic**
- **How it helped:** Implemented the semver status, safe vs latest upgrade, abandoned and license rules as pure, testable functions.
- **What I verified:** Calculated a score by hand ((100 + 40 + 0×0.5) / 2.5 = 56 → D) and the code matched. Tested real packages (express major behind, request deprecated) and the 0.x safe-upgrade rule.
- **Outcome:** The analysis follows my rules exactly.

**4. Scan API built in reviewed phases**
- **How it helped:** Split the API into a services phase and an HTTP phase so I could review each before running the next.
- **What I verified:** Kept the work on my own `feature/scan-api` branch instead of the branch Code0 suggested. Tested every endpoint and the error cases (400 VALIDATION_ERROR, INVALID_REPO_URL, INVALID_ID; 404 NOT_FOUND).
- **Outcome:** A complete backend API, with requests saved as a Postman collection.

**5. Code review and debugging**
- **How it helped:** Reviewed the whole repo and found real bugs: empty dependency objects, case-sensitive project names, wrong breaking-change detection for 0.x and prerelease versions, and failed lookups shown as "not found".
- **What I verified:** Reproduced each issue before fixing it, chose the fix order, and decided how failed lookups should behave (a new `lookupFailed` status and a 503 when most lookups fail). When my fixes broke 24 API tests, I used Code0 to find the root cause and checked whether the tests or the app were wrong.
- **Outcome:** All bugs fixed, and all tests pass.

**6. Authentication and per-user data isolation**
- **How it helped:** Built the User model, bcrypt hashing, the JWT middleware, the ownership checks and the React login flow.
- **What I verified:** A check script against the running server and two users in separate browsers confirmed that neither can see the other's data. When 79 tests failed after adding auth, Code0 helped trace the cause: the tests had been started without the Jest flag the MongoDB driver needs, so every database test failed to connect. It also checked and ruled out the rate limiters and a missing `JWT_SECRET` as causes. I then had the tests connect to the in-memory database in a way that works however Jest is started, and set the test secret in a Jest setup file.
- **Outcome:** All tests pass and each user only sees their own data.

Full details are in [CODE0_LOG.md](CODE0_LOG.md).

<details>
<summary><b>Other activities where I used Code0</b> (click to expand)</summary>

**package.json parser with validation**
- **How it helped:** Generated a pure parser with clear error codes using `semver.validRange`.
- **What I verified:** express and jest supported; `latest`, `file:` and `*` marked unsupported. Broken JSON → 400 INVALID_JSON, no dependencies → 400 NO_DEPENDENCIES, 151 packages → 400 TOO_MANY_PACKAGES.
- **Outcome:** Bad input is rejected early with clear messages.

**Unit and API tests**
- **How it helped:** Generated unit tests for the parser, analyzer and scoring, and API tests with Supertest and an in-memory MongoDB, mocking the npm registry so tests never use the network.
- **What I verified:** Ran the suite and checked that the tests can actually fail when the logic is wrong.
- **Outcome:** 7 suites, 166 tests passing, including the auth and ownership tests.

**Frontend built from the API response**
- **How it helped:** Code0 read the Scan model and API responses across files and built the pages using the real field names (`status`, `safeVersion`, `isBreaking`, `activity`).
- **What I verified:** Tested paste, upload and GitHub scans, the filters, search, the dependency toggle and the copy buttons; checked the history chart and compare view with two scans of the same project.
- **Outcome:** A working UI that turns scan data into clear upgrade steps.

</details>

## Known limitations and future work

- **Public repositories only:** GitHub scans read `package.json` from the repository root of a public repo, so private repos and monorepo sub-packages are not supported.
- **No vulnerability data:** DepInsight reports versions, deprecation, activity and licenses, but not known security advisories.
- **npm only:** only `package.json` is analysed, not other ecosystems. Lockfiles are not read, so "current" is the lowest version the range allows, not the installed one.
- **Registry limits:** the npm registry can be slow or rate limit requests. A lookup that fails after one retry is reported as "Not found" and left out of the score, and scans are capped at 150 packages.
- **`0.x` upgrades:** a minor bump of a `0.x` package is not flagged as breaking, although semver treats it as such.
- **Render free tier:** after inactivity the first request can take about 50 seconds, which is longer than the frontend's 20 second request timeout, so the first action may need a retry.
- **Scan rate limit:** scans are limited to 20 per 15 minutes per IP.
- **Sign-in:** only email and password are supported, with no password reset or email verification. Google sign-in (OAuth) is planned.
- **Session storage:** the login token is kept in `localStorage`, so a script running on the page could read it. httpOnly cookie sessions are planned.
