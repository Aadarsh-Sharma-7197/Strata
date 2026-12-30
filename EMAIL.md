# Strata email and workspace operations

## Connect the sender

Set EMAIL_PROVIDER=gmail in the ignored .env.local at the repository root. Set GMAIL_USER to the sending mailbox. Enable two-step verification and create a dedicated app password at https://myaccount.google.com/apppasswords . Put it only in GMAIL_APP_PASSWORD. Do not use a normal account password. Update the server environment separately when deploying. Restart after changing settings.

Set NEXT_PUBLIC_APP_URL to the actual app origin. Set AUTH_SECRET to a stable random secret of at least 32 characters. Pending jobs use a key derived from this secret. Rotating it makes older pending payloads unreadable. Configure MongoDB. Use STRATA_REQUIRE_VERIFICATION=true when checking the full sign-up flow. Vercel and private_dev enforce verification. Disable preview and test mode for delivery.

Run npm run check:gmail to verify the TLS connection and credentials without sending anything. Confirm inbox delivery separately with an authorized recipient. Run npm run check:release to inspect the hosted configuration. SMTP acceptance cannot prove inbox placement. No custom sender domain is needed for Gmail. EMAIL_PROVIDER=resend is an explicit alternative that requires RESEND_API_KEY and EMAIL_FROM. There is no automatic failover between providers.

## What sends email

| Event | Delivery and guard |
| --- | --- |
| Registration and resend | Verification link for the unverified account. Link lasts 24 hours. |
| Password recovery | Single-use link for an existing account. Link lasts 30 minutes. |
| Welcome | First verification or new verified OAuth account. Deduplicated by user ID and recipient. |
| Invitation | Select Email invitation in onboarding or Members. The link remains available to copy. Valid for seven days unless accepted or revoked. |
| Scheduled deadlines | One digest per workspace and local day for a verified assignee with open tasks due that day. |
| Weekly health | A Monday snapshot of activity, blockers, decisions and workload. Open Overview to see the saved report. AI summaries require separate owner consent. |
| Schedule changes | Pending suggestions go to owners and admins. Decisions go to the reporter and affected assignees. Only an authenticated, authorized reviewer can change the schedule. |

Manage the last three categories under Inbox → Email preferences. Each workspace has its own settings. Preferences and membership are rechecked before dispatch. Links open the configured app origin. The templates use inline styles, responsive tables and an independent text body.

## Jobs and recovery

Register /api/inngest with Inngest and set INNGEST_EVENT_KEY and INNGEST_SIGNING_KEY. The daily job runs at 08:00 UTC, determines the calendar date in each workspace time zone and uses a separate step for each workspace. The mail worker runs every five minutes with a maximum of 12 jobs per invocation. Scheduled sends and deferred retries require this worker. Account messages and requested invitations attempt delivery immediately.

Inspect mail_outbox by kind, state, attempts, created and updated. Never log sealed payloads. A two-minute lease protects concurrent workers. Temporary failures retry up to three total attempts. Permanent failures stop. Terminal jobs remove encrypted message bodies and retain metadata for 30 days. Expired pending jobs have a shorter TTL. After a provider accepts mail but before the database acknowledges it, a crash can cause repeat SMTP delivery. Stable message IDs help trace that case. A workspace write and the following notification are separate operations. Monitor failures and reconcile gaps before promising guaranteed delivery.

## Checks

Point MONGODB_URI at a disposable loopback server such as mongodb://127.0.0.1:27017/strata_test and set STRATA_TEST_ISOLATED=1 for the following checks. They use generated database names. Never run isolated checks with production credentials.

- npm run test:mail captures MIME messages on loopback, simulates 451 and 550 failures and renders all seven previews under test-results/email-preview.
- npm run test:mail:http starts a local production build on port 3216. Build apps/web first or pass the isolated build directory after --. The test requires a clean build directory without local env files.
- npm run test:integrity checks search updates, vector retention, workspace boundaries, operation history and graph propagation.
- npm run test:revisions checks concurrent changes and multi-page snapshots.
- npm run bench:search measures local term lookup including synonym expansion. This is separate from Atlas vector retrieval.

Run npm run check:push outside isolated mode to verify two synthetic Ably subscribers. npm run check:vector -- --probe uses synthetic data and the configured live Atlas and Gemini accounts. These probes use service quotas.

## Release evidence and outstanding checks

The Approvals view exposes up to 50 recent operations to workspace admins. Operation metadata excludes raw questions, briefs, recordings and provider exceptions. Started entries without a final state need investigation. This register covers the instrumented workspace endpoints, not every possible action in the application.

Consent-based audio transcription accepts MP3 or WAV clips up to 3 MB. Gemini receives the clip for transcription. Review speaker numbers and transcript content before saving. Private GitHub import accepts an exported JSON list of up to 20 commits, previewed in the browser. Automatic imports apply to public repositories only.

Before launch, verify the live Gmail inbox, Google and GitHub authorization and callback sessions, Google import consent, hosted scheduling and retries, reconnect and membership revocation, backup restoration and representative vector latency at scale. Measure operation coverage against an independent count of requests. Do not advertise 100% audit coverage or universal tenant isolation based on sample tests.
