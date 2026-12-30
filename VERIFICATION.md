# Strata verification record

## Scope and results

Production Next.js build with disposable MongoDB and local SMTP, 48 unit and integration tests, and 45 browser tests. Live semantic tests used synthetic text with the configured Gemini and Atlas services. All benchmark tooling is outside the application bundle. No new hosting service or paid tier is required.

### Tenant boundaries

The HTTP matrix made 94 access assertions across 26 route variants and additional role and relationship checks. It used two verified accounts, two workspaces, unauthenticated sessions, a nonmember, a member, an administrator, an owner, and removal followed by requests using the same session. Checks include reads, writes, project references, task lists, revision requests, heartbeat, token requests, report consent, activity, coverage, preferences, indexing, semantic search, invitations and workspace selection.

Board reads verify membership before fetching an existing revision. Writes recheck actor role immediately before compare-and-swap. Membership changes alter the Ably channel scope. Tokens can still be valid against the previous channel until expiration. New publications use a fresh roster. No document content is published on this channel. The isolated HTTP test does not establish live Ably revocation timing. The final membership read and write use separate MongoDB operations, so instantaneous revocation during a concurrent write is not guaranteed.

### Operation history

After workspace authorization, the tracked executor creates a separate admission before starting an operation, then creates the run record. If either write fails, the callback cannot execute. Terminal writes retry three times. Pending operations older than five minutes are classified as stalled. An interrupted run needs reconciliation before replay because its effects may have committed. Retry requests receive new IDs. A board history entry from a tracked command uses the run ID.

Owners and admins can POST {"mode":"coverage"} to /api/workspaces/{workspaceId}/reports. The reply includes counts of completed, declined, failed, pending, stalled and missing outcomes. Percent is terminal outcomes divided by version-two admissions. An empty denominator returns null. The query checks workspace, actor, operation, schema, status class and completion timestamp. The existing activity view remains unchanged.

The isolated audit exercise matched 25 independently counted HTTP requests with distinct receipts, one nested embedding operation and four earlier workspace operations. All 30 admissions had outcomes. Of these, 17 completed, 12 were declined, and one recorded a simulated provider outage. The test includes a successful draft, grounded answer, meeting transcription and embedding through an isolated provider double. Approval scenarios cover unauthorized review, revision, rejection, repeated action, stale version and successful approval. A separate database test removed a result and observed 66.66% coverage for two of three admissions. Further tests exercise an unavailable run store and stalled outcomes.

This is evidence for instrumented real-workspace operations. Demo fixtures, unauthenticated traffic, ordinary reads, account mail and operations before the migration are outside the denominator. Two collections in the same database do not provide immutable external evidence. New action paths must be added to the independent request matrix. The metric cannot detect an action that bypasses both admission and execution tracking.

### Semantic retrieval

| Test | Corpus | Queries | Median | P95 | Max | First result |
| --- | --- | --- | --- | --- | --- | --- |
| Live Gemini embedding and Atlas vector search | 12 synthetic topics and two filter controls | 24 distinct paraphrases | 477 ms | 596 ms | 616 ms | 24 of 24 |
| Local Potion and FAISS exact cosine | 100,000 synthetic records | 24 paraphrases repeated five times | 11.72 ms | 18.13 ms | 18.31 ms | 120 of 120 by topic |

Live test uses gemini-embedding-001 with 768 dimensions and the production nearest-neighbor function. P95 was 552 ms for embedding and 46 ms for Atlas. Percentiles are calculated independently. Timings exclude browser, authentication, audit persistence, cold starts and index propagation. All live queries were below one second. The live script reserves 36 embeddings against the shared daily limit and removes only its generated workspaces.

The isolated scale test uses minishlab/potion-base-8M, 256 dimensions and an in-memory exact FAISS index. It uses 12 repeated topic templates with generated record metadata. Mean precision at 12 was 98.61% by topic. This checks scale and topic retrieval. It does not demonstrate the latency of 100,000 distinct Gemini vectors on Atlas or real-world relevance. A representative hosted workload with concurrent users remains a separate release gate.

### Scheduling and recovery

The job test invokes the actual registered handlers through a local scheduler double, with 26 workspaces split between Asia/Kolkata and Pacific/Honolulu. First execution creates 26 reminders and 13 Monday reports. Replaying the job creates zero duplicate reminders. The test includes an index repair and checks each tenant’s run counts. A 12,049,388-byte board was restored from 23 serialized pages into a separate empty database. Concurrent writes, missing chunks and cross-workspace page requests are covered. This exercise does not validate a hosted backup restoration.

## Reproduction

Use a disposable local MongoDB with STRATA_TEST_ISOLATED=1, MONGODB_URI=mongodb://127.0.0.1:27017/strata_test, STRATA_ENV_MODE=local_dev and STRATA_AI_MODE=fixture. Keep live secrets out of the isolated build. Build the web application before HTTP tests.

- npm run test:tenants runs the account lifecycle, access matrix and audit checks against a production build. An optional build folder may follow --.
- npm run test:integrity checks search repair, actor isolation, audit faults and the dependency graph.
- npm run test:revisions checks snapshot restoration and concurrent edits.
- npm run test:mail checks all seven mail types against loopback SMTP.
- npm run test:schedules exercises the local schedule. This test skips outside isolated mode.
- npm test -- --minWorkers=1 --maxWorkers=2 runs the unit and integration suite.
- npm run test:e2e runs browser checks. Use a loopback PLAYWRIGHT_BASE_URL with an isolated app server and a dedicated output directory separate from active database and build files.
- For the offline scale check, create a separate Python environment and install tests/requirements-benchmark.txt. Run python tests/benchmark-semantic.py. The model is downloaded on first use.
- For the live check, use the configured app environment outside test mode and run npm run bench:atlas. This consumes quota. Do not run as part of routine CI.

## Deployment gates

Live Gmail requires a Google app password. Verify delivery to an authorized inbox. Complete Google and GitHub callbacks and Google import consent with the intended origin. Verify scheduled jobs and reconnect behavior after hosting. Keep development identities disabled, set the hosted HTTPS origin and run npm run check:release before deployment.
