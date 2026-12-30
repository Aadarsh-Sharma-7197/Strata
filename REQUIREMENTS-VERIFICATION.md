# Strata requirements verification

## Decision

The local production build passed the feature and benchmark checks below. Keep the public launch gate open until the hosted checks at the end pass. No deployment was made.

## Product checks

| Area | Evidence and scope |
| --- | --- |
| Project, task and dependency graph | A branching graph of 4,096 tasks passed. Cycles and references outside the project were rejected. Concurrent updates and revision recovery were exercised. |
| Realtime comments and presence | Team discussion and recovery passed in Chrome. A separate live Ably WebSocket and Upstash Redis test saw presence and a project refresh before polling. |
| Meetings | A synthetic WAV transcribed through Gemini on retry after a 503. The transcript included the decision and follow-up. Separate extraction tests cover labels, tentative wording and repeated saves. The server accepts 3 MiB per call. Browser splitting supports larger files up to 32 MiB and 20 minutes, with a 24,000 character total transcript limit. |
| Planning and risk | Live Gemini drafted a launch plan with dependencies. A task key in project chat triggered three proposed schedule changes. Dates stayed unchanged until approval. Tests cover revision, rejection, stale decisions and ambiguous chat. |
| Weekly health and deadlines | Live saved summary with two sources. Scheduled handlers ran against isolated MongoDB with a simulated scheduler. The first deadline pass updated 26 items and replay updated zero. Thirteen weekly reports were checked. |
| Duplicate detection | Local normalized title terms, synonyms and cosine similarity suggest pairs for review. This heuristic can miss paraphrases. No automatic merge. |
| Search and assistant | Local Potion 8M semantic retrieval, text retrieval and a live Gemini answer with a verified source. Imported private material is excluded from the shared external indexing path. New task visible after warming the semantic cache. |
| Integrations | Three public GitHub commits fetched and validated. Gmail and Calendar parsing, read-only previews and repeat imports tested with fixtures. Seven mail workflows checked via local SMTP capture. No new external mail sent. |
| Roles, tenant isolation and audit | 97 HTTP authorization decisions over 27 route variants. 27 independent request receipts matched. All 32 admitted operations in the reconciliation test reached a final state, including 19 completed, 12 declined and one simulated failure. No missing or stalled records. Separate tests exercise missing audit records and fail-closed admission. This measures tested operations, not every possible future action. |
| Client quality | 45 Playwright tests passed across desktop, tablet and mobile projects, including navigation, hydration, motion and accessibility checks. Production build, type checks, lint, 71 automated tests and 8 deterministic AI fixtures passed. |

## Interactive graph verification

Projects shows a directed dependency graph. Select a task to trace its links, then open its details or edit prerequisites. Above 60 tasks the view shows immediate neighbors and totals for the entire chain. Tests cover branching, joins, an isolated project, a 4,096-task chain, cycle prevention, unlinking, relinking and reload. All three workspace journeys passed on the final build, including the delayed inbox save and workspace switch regression checks. The other 42 browser checks passed on the graph build before the two workspace timing fixes.

## Release candidate checks

- Phase 1 added remaining-day estimates, a weekday critical path with slack, Gantt bars and connectors, graph zoom and pan, direct links, card movement and undo. The desktop browser created a link by dragging and restored a card after a move. Forecasts assume parallel capacity and start today. They do not replace committed dates.
- Phase 2 added server-validated recovery strategies. Reassignment assumes no saved time. Parallel work removes the named direct prerequisite only after review. Deferral clears a non-high-priority leaf's date. Owner or admin approval is required. Optional Gemini advice is separate from the scheduling calculations. Search updates reuse warm vector pages for a single revision of up to 500 changes without deletions. Cache misses and deletes may require a rebuild.
- Phase 3 added offline retry, usage and failure summaries, per-device inbox filters, owner board exports and self-service deletion with a fresh session. Profile deletion retains shared work, archived boards and history. Active shared-workspace owners must resolve ownership first. The export covers the board, not credentials, user records or the entire database. Restore checks use synthetic MongoDB data in a separate local database. Browser audio checks split and decoded 200 seconds into 90, 90 and 20 seconds without provider calls.
- Phase 4 keeps the existing OAuth identity collision policy. GitHub sign-in remains unverified for the affected account. Use a dedicated Atlas production user, database and index. No production deployment or hosted performance test is implied by this report.

## Search benchmark

See [raw results](tests/semantic-http-evidence.json) and [test workload](tests/semantic-http.cjs). A local Next.js production server with loopback MongoDB handled authenticated HTTP requests. The corpus was one project plus 100,000 synthetic meeting and document notes with repeated topic templates. An owner rebuilt the index in 63.175 seconds. This time is separate from query latency.

- 24 query phrasings, one initial request and three rounds at concurrency two. First query after rebuild took 267 ms on the running server.
- Median 197.47 ms, p95 338.22 ms, p99 800.22 ms. All 73 requests were under one second and matched completed audit records.
- Correct topic ranked first 73 times. Mean precision at 12 was 99.54% on these templates. This does not measure general natural-language accuracy.
- Local vector index limit is 125,000 records per workspace. Each worker caches two workspaces. Edits invalidate the snapshot. The first request after a change may need to reconstruct it. Broad tenant churn, cold serverless starts, hosted network latency and heavy concurrent editing remain unmeasured.

## Repeat locally

Use a disposable loopback MongoDB instance and a clean checkout with no live credentials. Install dependencies with npm ci and run npm run build. The build script downloads and verifies pinned MinishLab Potion base 8M files when absent. Use a separate directory for browser output so other test artifacts survive.

Set STRATA_TEST_ISOLATED=1, STRATA_ENV_MODE=local_dev, STRATA_AI_MODE=fixture, MONGODB_URI to a disposable mongodb://127.0.0.1:PORT/strata_test instance, MONGODB_DB_NAME to a disposable database and AUTH_SECRET to a fresh local value. Run from the repo root.

```sh
npm run typecheck
npm run lint
npm test
npm run eval:fixtures
npm run test:revisions
npm run test:integrity
npm run test:mail
npm run test:tenants
npm run bench:http
npm run test:e2e -- --output=test-results/browser
```

The live realtime check additionally needs Ably and Upstash settings. Live model checks use synthetic data and consume provider quota. Keep credentials out of test artifacts.

## Before public release

1. Confirm a working Vercel URL and production callback URLs. GitHub OAuth AccessDenied remains unresolved by request. Public code ingestion is independent of GitHub login.
2. Verify hosted MongoDB capacity, build-time model fetch and tracing, function runtime limits and the same benchmark with representative data, repeated edits and more concurrent tenants.
3. Verify Inngest registration, scheduled execution and retries. Check delivery to an authorized test inbox and reconnect production Google integrations with consent.
4. Compare hosted audit admissions to independently observed requests and exercise multiple concurrent workspaces with role changes. Repeat after new agent actions are added.
