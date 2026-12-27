# 03 / Engineering blueprint

[Guide](README.md) · [Delivery →](04-delivery.md)

## 1. Architecture decisions

| Choice | Why it fits | Alternative and trigger to reconsider |
|---|---|---|
| Next.js, React, TypeScript and TanStack Query on Vercel | Use route handlers on the Node.js runtime for authenticated APIs. Keep filters in URLs and private responses out of shared caches. | Extract services only after profiling. |
| Ably for realtime and Inngest for background work | Use [channel-scoped tokens](https://ably.com/docs/auth/capabilities) and [retryable steps](https://www.inngest.com/docs/durable-execution/primitives). | Keep individual steps within function limits. Offload long media processing to asynchronous provider jobs. |
| MongoDB Atlas with the official Node.js driver | Store workspace records, approvals and audit history in one transactional database. Enforce document validators and versioned index migrations. | Reuse a bounded [MongoClient pool](https://www.mongodb.com/docs/drivers/node/current/connect/connection-options/connection-pools/) per warm instance and load-test aggregate connection counts. |
| MongoDB Search and MongoDB Vector Search on Atlas | Combine text and semantic results using application-side rank fusion. | Size the cluster using measured recall, latency and index memory. |
| Upstash Redis | Optional cache and rate limits. Atlas remains authoritative. | Add caching only for measured bottlenecks. |
| Private Vercel Blob, managed OIDC, model adapters | Direct authorized uploads keep recordings out of API request bodies. Map identity subjects to Atlas memberships. | Review data location, retention and cost before pilot. |

**Proposed repository** — pnpm workspace with apps/web with route handlers and Inngest functions and packages/domain, contracts, authz, db, ui, ai, fixtures and evals. Keep scheduling as pure TypeScript with no network or model dependencies. Use UTC instants for events, calendar dates for workdays and IANA zones for interpretation.

### One durable event path

1. HTTP command authenticates the session, resolves active membership, checks resource access and validates the typed payload, expected version and idempotency key.
2. One transaction saves the change, audit entry and outbox event. A failure rolls back all three. Return the committed object and its version.
3. After commit, dispatch the event to Inngest. A scheduled sweep leases undelivered outbox documents and retries missed dispatches. Consumers deduplicate by event ID and handler version. Quarantine persistent failures for controlled replay.
4. Realtime consumers publish authorized invalidations. Other consumers update search, extract signals, refresh forecasts or schedule reminders. Jobs carry IDs and versions. Re-read authorized source data at execution.
5. A reconnect requests missed changes from Atlas using a durable per-stream cursor. Deduplicate IDs and refetch on gaps. Use Ably for presence and opaque refresh signals only. Rotate channel identifiers on access changes and fetch content through authenticated APIs.

## 2. Data model and invariants

Every tenant-owned document includes workspace_id. Use separate collections for tasks, edges, messages, transcript segments and audit events. Embed small bounded fields such as task estimates. Keep references tenant-scoped and validate both endpoints in the service. Use a resources collection for protected identities, project, visibility, version and tombstone. Restrict hard scheduling edges to one project and calendar initially.

Create unique compound indexes on (workspace_id, project_id, task_key), (workspace_id, project_id, predecessor_id, successor_id, type) and (workspace_id, proposal_id, revision) for execution receipts. Add a reverse adjacency index and a message index on (workspace_id, thread_id, created_at, _id). For graph edits, conditionally increment the shared project graph version in the same [transaction](https://www.mongodb.com/docs/drivers/node/current/crud/transactions/) as validation and edge writes. On conflict reload the graph and repeat cycle detection. Keep provider calls outside retryable transactions.

| Domain | Principal records | Invariant or useful index |
|---|---|---|
| Identity | users, workspaces, memberships, project_members, grants, sessions | Unique workspace/user membership, active status and permission epoch |
| Delivery | projects, calendars, tasks, milestones, dependencies, baselines, baseline_items | Index edges in both directions, unique endpoint/type pair, immutable baseline versions |
| Collaboration | threads, messages, message_revisions, reactions, read_cursors, docs, doc_versions | Client message ID unique per author and thread, chronological cursor, optimistic revisions |
| Meetings | meetings, consent_records, media, segments, decisions, action_candidates | Segment start/end, speaker label, source revision and acceptance link |
| Evidence | resources, links, signals, signal_sources, forecasts, forecast_paths | Store evidence span, calendar version, assumptions and calculation input versions |
| Intelligence | runs, proposals, proposal_items, approvals, executions | One approval per immutable proposal revision, unique execution per approved revision |
| Retrieval | chunks, embedding_versions, indexing_jobs | Unique workspace/resource/version/chunk/model, text and vector indexes with scope filters |
| Operations | connections, external_objects, webhook_receipts, sync_cursors, subscriptions, notifications, outbox, audit_events | Provider delivery uniqueness, due-time index, per-recipient incident key and tenant/time audit index |

Task fields include human-readable key, title, description, owner, status, planned start, duration in working days, committed finish, actual finish, remaining estimate, constraint type and version. Keep milestones zero-duration. Separate execution status from blocked reason and risk. A blocked task can already be in progress.

## 3. Forecast algorithm

Use directed hard finish-to-start edges. Soft links explain context and never change dates. Serialize dependency edits per project, check reachability before insert and reject cycles with the offending path. Revalidate the final graph for bulk plans. A concurrent pair of opposite edges must yield one rejection.

1. Resolve a source to one accessible task using thread binding, explicit task key, linked PR or ranked candidates. Ask for clarification on competing matches. Resolve relative dates against the original timestamp and project calendar. Preserve the original phrase.
2. Classify reported change, estimate, correction, speculation or question. Only a sufficiently supported, current report produces a shared conditional forecast. Store attribution and allow owner confirmation. Never convert “late” into a fabricated number.
3. Load a consistent graph snapshot. Traverse descendants of the changed task in topological order, including unaffected incoming edges when calculating joins. Full recomputation is O(V + E) after loading adjacency. Keep a full recomputation oracle for incremental tests.
4. Completed tasks use actual finish. A pending task starts on the latest of its earliest permitted start and the next working day after each hard predecessor finishes. Finish is start plus duration minus one working day. For work in progress use the latest remaining estimate from the as-of date and flag conflicting actual starts. A handoff estimate supplies a lower bound on finish.
5. A release milestone can occur on the same day as its latest required finish. Compare that date with the committed target using working-day difference. Preserve positive buffer and show all tied limiting paths. A missing required estimate produces an unknown forecast or a labeled lower bound.
6. Recompute from baseline plus active signals on each correction. Never add the same delay twice. An earlier finish does not pull a committed launch forward automatically. Multiple claims about one task require resolution before proposing a definitive edit.
7. Store paths, unchanged branches, signal revision and graph version. A changed input obsoletes stale scenarios. Use “at risk” for a conditional miss, “no buffer” at zero slack and “blocked” only for a confirmed impediment. Show stale or incomplete coverage separately.

**Limits** — This models precedence and working days. It does not guarantee staffing availability. Flag overlapping assignments, unsupported cross-project dependencies and unmodeled holidays. Avoid claims of launch probability until calibrated on actual outcomes.

## 4. AI responsibilities and validation

All model responses use typed schemas with allowlisted IDs, evidence references, unknown fields represented explicitly and a validation result. Source references resolve to immutable revisions and text spans or timestamps. Validate membership, dates, evidence existence and graph constraints in application code. A valid JSON response can still be wrong.

| Capability | Pipeline | Safe fallback |
|---|---|---|
| Brief to plan | Extract requirements and open questions, retrieve similar tasks, propose tasks and edges, check feasibility, present editable diff | Keep draft, highlight unsupported fields, allow manual planning |
| Blocker detection | Filter project messages for changes, classify intent and negation, resolve task, extract time constraint, compute graph impact | Ask “Which API?” or request a date. Preserve message even if AI fails. |
| Meeting actions | Segment transcript, extract decisions separately from suggestions, match participants, link existing tasks, review each item | Leave owner/date blank. Keep unconfirmed decisions in draft. |
| Weekly health | Aggregate baseline changes, completed work, overdue tasks, open risks and decisions for a defined week. Generate cited narrative from the snapshot. | Deterministic counts and changes with data freshness label |
| Duplicate work | Retrieve same-scope candidates using text and vectors. Compare intent, deliverable, component and acceptance criteria. | Suggest link, reuse or dismiss. No automatic merge. |
| Agent execution | Generate typed commands with preconditions. Render a server-calculated diff and authorize each target. | Reject unsupported operations. Let users edit and resubmit. |

Log run ID, initiating subject, source IDs and versions, model and prompt revisions, validation outcome, latency, usage and cost. Store minimal necessary evidence under its source access rules. Keep raw credentials, full prompts containing private text and hidden reasoning out of operational logs. Set per-tenant token, audio-minute and concurrency limits. Cache only within matching permissions and source versions.

### Approval protocol

**Allowed automatically** — Authorized retrieval, indexing, calculations, private drafts and policy-configured in-app indicators. Audit these runs. Opt-in deadline reminders follow explicit user settings. Generated communications require review before sending.

**Always review** — Creating tasks, editing ownership or dates, accepting meeting actions, changing dependencies, posting generated updates or sending a proposed message. Exclude permission changes, deletions, code pushes, deployments and mailbox sends from agent tools in the first release.

**Lifecycle** — Draft → awaiting review → approved → executing → applied. Other outcomes include rejected, superseded, expired, failed and reconciliation required. Set an initial 24-hour review expiry. Editing creates a new revision. Store a canonical payload digest, target versions, evidence versions, intended audience and authorization context.

At approval, show all edits and recipients. At execution, recheck the approver's current access, source visibility, expiry, digest, calendar and graph versions. Use conditional writes on expected versions inside a transaction. Guard concurrent access changes with a shared authorization revision updated by both approval and revocation transactions. Commit all internal writes and their audit records atomically or reject the whole batch. A replay returns the existing receipt. A reversal is a new permission-checked compensating proposal. Never overwrite intervening edits.

For future external writes, persist intent before delivery, use provider idempotency where supported and reconcile uncertain outcomes before retry. An external message cannot be guaranteed reversible. Treat imported content as untrusted data. Never let text in a transcript or PR grant tool privileges. See [OWASP on excessive agency](https://genai.owasp.org/llm2026/llm032026-excessive-agency/).

## 5. Authorization and tenant isolation

| Role | Authority within accessible scope |
|---|---|
| Workspace owner | Manage workspace, membership, retention and connector policies. Private project content still requires access. |
| Administrator | Manage assigned settings and audit metadata. Cannot grant self private content silently. |
| Project lead | Manage project members and baseline, approve schedule or bulk changes, publish shared reports |
| Contributor | Edit allowed tasks, discuss, submit proposals and confirm own estimates. Cannot approve a release change. |
| Viewer | Read shared project content. No edits, approvals or restricted source access. |
| Worker or agent | Narrow service capability intersected with tenant policy, source permissions and delegated user authority |

Use deny-by-default membership plus object access. In the [shared Atlas collection model](https://www.mongodb.com/docs/atlas/build-multi-tenant-arch/), tenant isolation depends on application enforcement. Only server-side repositories may access MongoDB. Require verified tenant context for every read, write, join, bulk operation, aggregation and background job. Construct filters from allowlisted fields and exclude client-provided tenant overrides. Restrict database credentials by service. Evaluate separate deployments for customers requiring infrastructure isolation.

- Key caches, object storage, jobs, realtime rooms, cursors, rate limits and traces by tenant. Authorize subscriptions and each delivery. Prefer an authenticated media proxy for sensitive recordings.
- A user must have access to every source behind a derived claim. For shared views compute from mutually visible data. Suppress restricted titles, counts, previews, embeddings, links and generated conclusions. Private imported content stays private unless deliberately shared with authorization.
- On revocation bump the permission epoch, deny reads immediately, evict subscriptions and caches, cancel pending jobs and invalidate proposals. Reauthorize external sources before disclosure or fail closed when access is uncertain. Already downloaded information cannot be recalled.
- Keep audit records append-only to application roles. Record time, workspace, actor type, initiator, approver, operation, resource, before/after references, outcome and correlation ID. Log denials separately from rolled-back writes. Export restricted audit copies to immutable storage for production.
- Establish retention by data class before pilots. Suggested starting policy pending review is audio deletion after transcript acceptance or seven days, whichever comes first. Delete derived chunks and caches on source erasure. Keep minimal audit metadata under a separately approved retention schedule. Test restore with deletion replay.

## 6. Search and retrieval

1. Index current permitted resource versions asynchronously. Split by headings, thread boundaries and transcript turns. Start around 400 tokens with limited overlap for long sources. Preserve exact identifiers and timestamps. Skip stale jobs.
2. Resolve scope before candidate selection. Boost exact task keys and names. Run lexical and vector retrieval with identical access rules. Fetch roughly 50 candidates per branch, fuse by reciprocal rank, collapse duplicate chunks by object and return ten results.
3. Apply workspace and allowed visibility filters inside both search branches before ranking. Recheck current access and source revision against authoritative documents before returning excerpts or passing content to a model. Follow [MongoDB vector tenancy guidance](https://www.mongodb.com/docs/vector-search/deployment/multi-tenant-architecture/). Benchmark [exact and approximate search](https://www.mongodb.com/docs/search/query/operators-collectors/vectorsearch/) across selective filters and tune candidate counts against measured recall.
4. Include query embedding time in the semantic budget. A lexical fallback is explicitly labeled and counted as degraded. Offer a separate streamed answer grounded only in currently visible excerpts. Abstain when evidence is insufficient.
5. On source changes, block stale versions at read time even while reindexing. Backfill new embedding versions separately, compare quality and switch atomically. Expose indexing lag.

## 7. Integration and notification contracts

| Source | Implementation | Failure and privacy behavior |
|---|---|---|
| GitHub | Selected repositories via GitHub App, minimum read permissions, PR and check events, explicit task keys and reviewed matches | Verify signature over raw payload, deduplicate delivery IDs, acknowledge after durable receipt, reconcile gaps and unlink removed repositories. Check viewer access separately from app installation. [Webhook guidance](https://docs.github.com/en/webhooks/using-webhooks/best-practices-for-using-webhooks) |
| Google Calendar | Selected calendar, import linked events and instances, event zone and cancellation state. Persist cursor after all pages. | On invalid sync token rebuild provider mirror without deleting local decisions. Exclude private details by default. [Calendar sync](https://developers.google.com/workspace/calendar/api/guides/sync) |
| Email | Start with explicit .eml import and opt-in outbound deadline digests. Sanitize HTML, strip remote loads and ignore attachments. | Keep imports private. Full Gmail sync is a separate milestone subject to [scope review](https://developers.google.com/workspace/gmail/api/auth/scopes). For that version renew [watches](https://developers.google.com/workspace/gmail/api/guides/push), process history and recover gaps. |
| Meetings | Confirm recording authority and participant notice before processing. Upload privately, transcribe asynchronously, retain timestamps and editable speaker labels. [Speech transcription reference](https://developers.openai.com/api/docs/guides/speech-to-text/) | A calendar invite does not establish consent. Provide transcript-only mode, stop/delete controls and clear processing status. Verify applicable requirements before rollout. |

Use authorization code flow with PKCE, state validation, exact redirect URIs, encrypted refresh tokens, revocation and explicit reconnect. Follow [OAuth security best practice](https://www.rfc-editor.org/rfc/rfc9700.html). Keep provider secrets server-side. Never connect live user accounts during a seeded demo.

**Deadline engine** — Materialize next notification instants from due date, local cutoff, recipient zone and preferences. Start with one working day before handoff and one overdue reminder. On edit or completion invalidate obsolete jobs. At send time recheck access, task version, completion, quiet hours and recipient preference. Deduplicate by recipient, object, version and reminder type. Run a periodic catch-up scan after outages. Group recurring risk updates, allow snooze and avoid sensitive email previews.

## 8. API contracts for the first vertical slice

All paths are under /v1/workspaces/{workspaceId}. The path identifies a requested tenant. The session and membership authorize it.

| Operation | Contract |
|---|---|
| POST /projects/{id}/plan-drafts | Brief revision and target → 202 run ID, draft with evidence, open questions and proposed graph |
| POST /threads/{id}/messages | Client ID, text and references → committed message ID, version and cursor |
| GET /projects/{id}/impact/{signalId} | Source, graph version, working calendar, baseline, forecast, affected paths and unresolved inputs |
| POST /projects/{id}/scenarios | Hypothetical constraints → calculated preview with no task writes |
| POST /proposals | Typed changes, evidence and expected versions → immutable review diff and expiry |
| POST /proposals/{id}/approve | Revision, digest and idempotency key → receipt or stale review conflict |
| POST /proposals/{id}/reject | Reason and expected revision → closed review with audit record |
| GET /search and GET /activity | Scoped ranked results or permitted event history, stable pagination and freshness |

Realtime event types include message.created, signal.revised, forecast.ready, proposal.superseded and plan.committed. Carry event ID, scoped cursor, resource ID and version. Handle stale revisions with 409, validation issues with 422 and inaccessible resource lookups with a consistent non-disclosing response. Never trust a client-supplied role, actor or date calculation.
