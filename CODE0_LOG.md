# Code0 Development Log – DepInsight

Each entry records one development activity where I used the Code0 VS Code extension:
what I asked, how it helped, what I verified myself, what I changed, and the outcome.

---

## Activity 1: Setting the architecture rules before writing code
- **What I asked Code0:** I gave it the project context (layered backend: routes → controllers → services, `asyncHandler`, `ApiError` with one central error handler, fixed success/error response shapes) and asked it to confirm and list questions before writing any code. Then I asked it to build the Express base setup.
- **How it helped:** It asked 8 useful clarifying questions (test framework, registry access and caching, scoring rules, license risk, auth, input types, env names, branch) and generated the base setup in the agreed structure.
- **What I verified myself:** `GET /api/health` returned 200; an unknown route returned 404 in the agreed error shape.
- **What I changed or rejected:** Code0 proposed native `fetch` with an in-memory cache and the env name `MONGO_URI`. I changed these to axios with a MongoDB TTL cache (so the cache survives restarts) and `MONGODB_URI`. I also gave it fixed scoring and license rules instead of letting it invent them.
- **Final outcome:** An Express 5 base with consistent responses that every later feature followed.
- **Screenshot:** screenshots/code0-1.png

## Activity 2: package.json parser with validation
- **What I asked Code0:** Build `parsePackageJson` to validate input, extract dependencies and devDependencies, and mark unsupported version ranges.
- **How it helped:** Generated a pure function with clear error codes, using `semver.validRange`.
- **What I verified myself:** With my own check script: `express` and `jest` were supported; `latest`, `file:../y` and `*` were marked unsupported. Broken JSON → 400 `INVALID_JSON`, no dependency fields → 400 `NO_DEPENDENCIES`, 151 packages → 400 `TOO_MANY_PACKAGES`.
- **Final outcome:** Bad input is rejected early with clear errors.

## Activity 3: npm registry service with caching and batching
- **What I asked Code0:** Fetch package data from the npm registry, reduce the large registry documents to only the fields needed, cache them in MongoDB for 6 hours, and fetch in batches of 8.
- **How it helped:** Built the service with scoped-name encoding (`@scope/pkg`), one retry on timeout/5xx, 404 handling and batching.
- **What I verified myself:** Ran my check script twice. A batch of 10 packages took **3212 ms** cold and **457 ms** from the cache (about 7× faster). `@types/node` worked. A non-existent package returned "not found" without crashing and was not cached. In MongoDB Atlas I checked that cached documents only contain versions, latest, publish times, deprecated messages and license.
- **Final outcome:** Repeat scans are much faster and the database stays small.

## Activity 4: Analyzer and scoring logic
- **What I asked Code0:** Implement version status (up to date / patch / minor / major / deprecated), safe vs latest upgrade, abandoned detection, license risk, and the weighted health score with grades.
- **How it helped:** Generated pure functions, which made them easy to test on their own.
- **What I verified myself:** Worked out a score by hand: (100 + 40 + 0 × 0.5) / 2.5 = 56 → grade D, and the code matched. Checked real packages: `express ^4.18.0` → major behind with a safe 4.x upgrade; `request` → deprecated; and the 0.x rule (`^0.1.0` stays within 0.1.x). [Adjust if any result differed.]
- **Final outcome:** The analysis follows my rules exactly.

## Activity 5: Scan API built in reviewed phases
- **What I asked Code0:** Build the GitHub service, the scan pipeline, validation, rate limiting, controllers and routes.
- **How it helped:** Code0 split the plan into two phases (services, then the HTTP layer), so I could review each part before running the next.
- **What I verified myself:** Code0 offered to build on a new `code0/scan-api` branch; I chose my own `feature/scan-api` branch to keep one branch per feature. I tested a paste scan, a second scan of the same project, compare, a GitHub scan and project history, plus error cases: missing projectName → 400 `VALIDATION_ERROR`, bad repo URL → 400 `INVALID_REPO_URL`, `/scans/123` → 400 `INVALID_ID`, unknown id → 404 `NOT_FOUND`.
- **Final outcome:** The full backend API works; requests are saved in `server/postman/DepInsight.postman_collection.json`.

## Activity 6: Unit and API tests
- **What I asked Code0:** Write unit tests for the parser, analyzer and scoring, and API tests with Supertest + mongodb-memory-server, mocking the npm registry so tests never use the network.
- **How it helped:** Generated test suites covering normal cases, edge cases and error responses.
- **What I verified myself:** Ran `npm test` and checked the tests can actually fail. [Describe your check, e.g. changing the major score from 40 to 50 made a test fail, then reverting it.]
- **Final outcome:** 4 test suites; 109 tests now pass.
- **Screenshot:** screenshots/tests-passing.png

## Activity 7: Building the frontend from the API response
- **What I asked Code0:** Build the New Scan page (paste / upload / GitHub) and the Scan Result page (score card, status badges, package table with filters and search, upgrade commands, abandoned alert), then the Projects and History pages with the chart and compare view.
- **How it helped:** Code0 read the Scan model and API responses across files and used the real field names (`status`, `safeVersion`, `isBreaking`, `activity`) without me listing every field.
- **What I verified myself:** Tested all three input types, the filters, search, the dependency toggle, and the copy buttons (I pasted the copied npm commands into a terminal without running them to check they were valid). Scanned the same project twice and checked the history chart and compare view.
- **Final outcome:** A working UI that turns scan data into clear upgrade steps.
- **Screenshot:** screenshots/scan-result.png, screenshots/history-compare.png

## Activity 8: Code review and debugging
- **What I asked Code0:** Review the whole repo for bugs and edge cases, list them with causes, and change nothing until I chose what to fix.
- **How it helped:** It found real issues: (1) an empty `dependencies` object was saved as an empty scan, (2) project names were case-sensitive, (3) a 0.x minor bump was not flagged as breaking and `2.0.0-beta.1 → 2.0.0` was treated as a major upgrade, (4) failed registry lookups were shown as "not found", and large scans could time out.
- **What I verified myself / decided:** I chose the fix order. For failed lookups I made the design decision: a new `lookupFailed` status that is excluded from the score, a 503 `REGISTRY_UNAVAILABLE` when most lookups fail, and a longer client timeout for large scans. After my fixes, 24 API tests failed and the run hung for about 4 minutes; I used Code0 to find the root cause, then checked whether the tests or the app were wrong before accepting the fix.
- **Final outcome:** All 109 tests pass in about 11 seconds.
