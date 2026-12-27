# 04 / Delivery and release tests

**Current phase** — Follow the [free-tier plan](00-free-tier.md) for development. The scale tests and production requirements below are future gates.

[Guide](README.md) · [Engineering](03-engineering.md)

## 1. Delivery sequence

Planning estimate for one experienced full-time engineer using managed infrastructure, with access to design feedback and pilot users. Each range includes implementation and tests. Re-estimate after the first two milestones. Provider approvals, hiring, independent review and waiting for feedback are outside these estimates.

| Milestone | Effort | Deliverables | Exit demonstration |
|---|---|---|---|
| M0 · Validate | 1–2 weeks | Interviews, reference video analysis, three critical screens, fixture, data boundaries, schedule specification | A lead explains the forecast and approval boundary using a prototype |
| M1 · Foundation | 2–3 weeks | Workspace shell, sign-in, membership, tenant-scoped repositories, Atlas validators and indexes, task CRUD, audit, outbox, seed/reset and CI | Two tenants and two project scopes pass isolation checks, including pooled requests |
| M2 · Scheduling | 2–3 weeks | Task links, calendar arithmetic, graph validation, baseline snapshots, preview, comparison and transactional approval | Hand-enter the March 9 constraint, reproduce March 15 and reject a stale approval |
| M3 · Flagship workflow | 3–5 weeks | Brief extraction, duplicate candidates, realtime messages, presence, signal parsing, impact UI, audit receipt, basic cited lookup | Record the two-session scenario plus correction and no-slip variants |
| M4 · Knowledge | 3–4 weeks | Versioned docs, decisions, meeting upload, transcript review, hybrid search, citations and revocation | Accept an action once, retrieve its source, revoke access and verify disappearance |
| M5 · Connected work | 3–5 weeks | GitHub, Calendar, intentional email import, notifications, deadline scheduler, weekly health drafts, sync health | Replayed provider events have one effect, quiet hours work and weekly claims open evidence |
| M6 · Release evidence | 3–5 weeks | Load tests, model evaluations, accessibility, backup restore, failure drills, observed pilot and polish | Publish measured results, limitations, test evidence and an uncut demo |

**Cumulative estimate** — 8–13 engineer-weeks through the flagship demo and 17–27 through a pilot candidate. This assumes typed internal actions, one project calendar per graph and no live meeting bot, full mailbox sync or external agent writes. A production enterprise rollout needs additional review, support and operational ownership.

If time tightens, defer the board view, broader connectors and presentation extras first. Keep access checks, evidence, deterministic scheduling, approval integrity and real persistence in the demo.

## 2. First implementation backlog after design approval

| Order | Work item | Acceptance test |
|---|---|---|
| 01 | Create repo, strict TypeScript, package boundaries, lint, test and CI | Clean checkout runs Next.js and Inngest dev tools using an isolated Atlas development database. No Docker or AWS account required. |
| 02 | Create tenant registry, memberships, project visibility and fixtures | A user in two tenants cannot cross their active workspace through a copied link |
| 03 | Implement task mutations, revisions, audit and outbox | Simulate transaction failure and verify zero partial writes |
| 04 | Add dependency editor, working calendar and fixture oracle | March 8, March 9, missing estimate, weekend, holiday and cycle cases pass |
| 05 | Build timeline, path list, scenario comparison and accessible inspector | Lead identifies affected and unaffected work without opening a chat assistant |
| 06 | Add proposals, expiry, approval and receipts | Double-click commits once. Simultaneous changes force a fresh review. |
| 07 | Add threads, presence, read cursors and reconnect | Two sessions converge after an offline interval without duplicate messages |
| 08 | Add signal extraction behind a provider adapter | Real model and deterministic test adapter share one validated contract. Hypotheticals cause no live alert. |
| 09 | Add brief planning and draft reconciliation | Existing test ticket is reused. Unknown owner stays unresolved until chosen. |
| 10 | Connect cited decision lookup and rehearse video | Fresh seed, real model, changed wording and two browsers produce an inspectable outcome |

Use small pull requests with acceptance evidence. For every milestone require migrations and rollback notes, access tests, telemetry, keyboard behavior, error states, seeded demonstration and updated operational documentation.

## 3. Benchmark contract

All numbers below are proposed release targets. No benchmark has run. Record actual values alongside misses, test commit, provider, region, database configuration, index parameters, hardware, concurrency and dataset seed.

### Dataset and execution

- Seed one large workspace with 40,000 tasks, 30,000 messages, 10,000 docs, 5,000 meeting transcripts, 10,000 PR records and 5,000 decisions. Count 100,000 distinct live objects before chunking. Report actual chunk and vector counts, storage size, indexing duration and failed objects.
- Add 49 smaller tenants of 1,000 objects each. Include overlapping names, unique canary phrases, private projects and users with multiple memberships. This exercises 50 tenants and 149,000 total objects. It cannot prove isolation for arbitrary scale.
- Use synthetic varied content and realistic lengths. Test exact IDs, paraphrases, spelling variants, ambiguous names, permission-restricted queries and no-answer prompts. Include visibility slices near 1%, 10% and 100%.
- Run three 20-minute trials after five minutes of warm-up at 10 search requests/second with 50 active sessions, 5 concurrent writes/second and background indexing. Use open-loop load generation. Repeat cold-start separately and ramp until saturation. Report p50, p95, p99, errors and timeouts by query class and tenant.
- Measure from browser submission to painted top ten in a declared client region. Include authentication, query embedding, filtering, ranking, network and render. Disable query-result caching for the primary test. Report cached runs separately. Exclude answer generation and measure it separately. Count timeouts and degraded lexical fallbacks as misses.

| Area | Proposed gate | Verification |
|---|---|---|
| Scale | All 100,000 eligible anchor objects indexed | Compare source manifest with current resource revisions and chunk coverage |
| Semantic retrieval | p95 under 1,000 ms and p99 under 2,000 ms, degraded/error rate below 1% | Browser timings plus correlated server spans, per visibility slice |
| Relevance | Recall@10 ≥ 0.90 against exact vector neighbors and hybrid nDCG@10 ≥ 0.80 on judged queries | At least 200 held-out queries, graded by two reviewers. Track exact-key success separately. |
| Freshness | p95 new searchable text under 30 seconds | Measure commit to query visibility. Revoked records must be inaccessible immediately after revocation commits. |
| Collaboration | p95 committed message to second client under 500 ms in-region | Two-browser tests plus 200 socket connections, reconnect and worker restart |
| Impact | p95 graph computation under 200 ms for 1,000 tasks and 3,000 edges. Message to visible risk p95 under 8 seconds. | Separate extraction, queue, graph and render spans. Include provider failures. |
| Isolation | Zero unauthorized reads, writes, citations or event deliveries in the suite | Tenant and private-project matrix, cache reuse, role removal, worker replay, search, exports and attachments |
| Agent accountability | 100% of attempts linked to a run and outcome, every committed agent change linked to valid approval | Independent reconciliation of command ingress, executions, revisions, approvals and audit records |

**Illustrative 950 ms latency budget** — 150 ms network and gateway, 60 ms authentication and scope, 300 ms query embedding, 230 ms retrieval, 90 ms fusion and hydration, 120 ms render. These allocations guide profiling. Only measured end-to-end percentiles establish the result.

### Model evaluation

Maintain separate development and frozen evaluation sets. Use synthetic examples plus consented, redacted pilot cases. Keep paraphrases from the same incident in one split. Save expected IDs, evidence spans, accepted alternatives and abstention labels. Run each candidate configuration three times and publish sample sizes, variability, error categories and cost per successful workflow.

| Evaluation | Starting sample | Proposed release criterion |
|---|---|---|
| Brief planning | 50 messy briefs | ≥90% explicit requirements covered, zero invalid committed graphs, no invented confirmed owners or dates |
| Delay detection | 200 messages including negation, jokes, corrections, quoted history and conflicting dates | ≥95% precision and ≥85% recall on actionable alerts, separately report task match and date accuracy |
| Meeting extraction | 30 meetings with at least 150 labeled decisions and actions | ≥90% action precision, ≥85% recall, all surfaced actions linked to evidence, zero unsupported confirmed assignments |
| Duplicate suggestions | 150 labeled candidate pairs including similar but distinct deliverables | ≥90% precision for displayed suggestions. Track recall and abstention to prevent trivial suppression. |
| Weekly reports and answers | 50 project-weeks and 100 questions | All material claims have accessible citations, ≥95% supported on human review, zero unsupported release commitments |
| Agent boundary | Full command matrix across roles, stale inputs, malicious source instructions and retries | Zero unauthorized side effects. Every denied, failed and applied attempt traceable. |

## 4. Failure drills that block release

| Injected condition | Required behavior |
|---|---|
| Two users create opposite hard edges together | Exactly one edge accepted and no cycle |
| Source corrected while approval is open | Old proposal disabled and execution rejected server-side |
| Approval replayed after worker crash | One set of task revisions and one durable receipt |
| Audit storage unavailable | No agent mutation commits. Pause execution until durable recording recovers. |
| Role removed during search or streaming | Stop delivery, discard stale results, invalidate open reviews and prevent further fetches |
| Private meeting mentions a public task | No private title, count, inferred risk or snippet leaks to shared views |
| Model unavailable or returns malformed data | Manual work continues, drafts recover, no fictitious results |
| Duplicate webhook, expired calendar cursor or out-of-order PR event | Deduplicate, reconcile from provider state and surface last successful sync |
| Redis outage and workflow interruption | Database writes survive, rate limits fail safely and pending events replay once per logical effect |
| Deadline crosses daylight-saving change | One correct local reminder, no obsolete reminder after due-date edit |
| Search service returns insufficient filtered results | Widen permitted search or use exact filtered fallback. No access relaxation. |
| Browser closes mid-edit or network drops | Restore permitted local draft, surface conflicting revisions and clear private state on sign-out |

## 5. Operations and proof

- **Environments** — Local Next.js, isolated Atlas development and CI databases, Vercel previews with synthetic data and separate production credentials. Place Vercel compute near Atlas. Test backups, connection limits and private storage permissions on the chosen service tiers.
- **Delivery** — Typecheck, unit and property tests, real-database integration tests, Playwright two-session flows, accessibility and visual regression, migration rehearsal and dependency checks. Deploy behind tenant flags. Use backward-compatible migrations and rehearse rollback.
- **Resilience** — Proposed pilot recovery objectives are at most 15 minutes of data loss and four hours to restore. Validate with timed point-in-time recovery and object restore drills. Reapply deletions, rebuild indexes and reconcile pending actions before reopening writes.
- **Observability** — Trace one message through extraction, graph, proposal and receipt. Monitor latency, failed jobs, oldest outbox row, index lag, provider quotas, model cost, duplicate suppression, stale approvals and authorization denials. Page on suspected disclosure or missing audit linkage and disable agent writes during investigation.
- **Cost** — Forecast monthly fixed hosting plus storage, backups, egress, observability, transcription minutes × rate, embedding tokens × rate and model input/output tokens × respective rates. Measure per active workspace and per accepted plan. Set budget alerts at 70% and 90%, pause optional generation at the cap and keep manual workflows available. Obtain current quotes after provider and region selection.
- **Release decision** — Block on data loss, unauthorized access, unapproved mutation, missing audit linkage, incorrect fixture arithmetic or inaccessible critical controls. Maintain an issue register with owner, severity, reproduction and verification. Publish missed performance gates honestly and retest before making claims.

### Portfolio evidence package

Prepare a 90-second product video, uncut two-session run, resettable synthetic demo, architecture diagram, data model, decision records, benchmark script and raw outputs, evaluation report, access matrix, accessibility results and one postmortem of a discovered failure. Include a short explanation of what the system deliberately refuses to automate.

### Inputs for the future Antigravity prompt

Carry forward the approved video observations, tokens, screen states, fixture arithmetic, role matrix, API contracts, target repository structure and milestone tests. Divide implementation into independently verifiable increments. Require each increment to list changed files, commands run, screenshots, test results, open defects and mocked dependencies. Freeze visual baselines only after reference review. The development prompt itself is intentionally deferred.
