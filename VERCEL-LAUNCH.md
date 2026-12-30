# Strata launch checklist

[Project](https://vercel.com/aadarsh-sharmas-projects/strata-workspace-ai) · [Environment variables](https://vercel.com/aadarsh-sharmas-projects/strata-workspace-ai/settings/environment-variables)

Use this Hobby project for a personal, noncommercial portfolio. Check [Vercel terms](https://vercel.com/legal/terms) before commercial use. Stay on free plans, decline billing upgrades and use synthetic data. A free quota can run out. Keep a local demo available.

## 1. Secure the accounts

Change the Google account password previously shared in chat and revoke the exposed Resend key. Review recent sessions. Do this before creating the Gmail app password. Never send credentials in chat, commit them, or upload an entire local environment file.

The assigned origin is https://strata-workspace-ai.vercel.app without a trailing slash. The project uses Next.js, Node 22, root directory `apps/web`, shared files outside that root enabled and automatic install/output settings. Run the CLI from the repository root. Leave Git disconnected until the tested changes are committed and reviewed. Connecting an older main branch risks deploying stale code.

Keep Preview protected and separate. Its six settings disable developer identities, require verification and select private mode, fixture AI, no push and no vector search. Leave Preview free of credentials. In Vercel select **Production only** for each remaining value below. Mark secrets Sensitive. The Google public client ID is designed to be visible. Check for accidental whitespace and duplicate overrides. Environment changes require a new build.

## 2. Create the session secret and database

1. Generate a fresh `AUTH_SECRET` in PowerShell. Paste from the clipboard directly into Vercel, save it securely and clear the clipboard. Rotating it can invalidate existing sessions and encrypted data.

```powershell
node -e "process.stdout.write(require('node:crypto').randomBytes(48).toString('base64url'))" | Set-Clipboard
```

2. In [Atlas](https://cloud.mongodb.com/) use a free cluster. Create a separate database user with readWrite only on `strata_production`. Under Connect → Drivers copy its SRV connection string into `MONGODB_URI`. Encode special characters in the username and password. Use the Atlas TLS defaults. The project already sets `MONGODB_DB_NAME=strata_production`. Never reuse the development user.
3. Check [Atlas network access](https://www.mongodb.com/docs/atlas/security/ip-access-list/) against [Vercel outbound networking](https://vercel.com/docs/networking). A laptop IP only enables local checks. Hobby egress can change. If a stable narrow allowlist is mandatory, pause the launch until compatible networking is available. Do not silently allow all IPs.
4. In Atlas Data Explorer create `strata_production.work_search`. With a separate administrator account create a Vector Search index named `strata_vector` using the JSON in [scripts/atlas-vector.json](scripts/atlas-vector.json). Wait for READY. Check 768 dimensions, cosine similarity and filters on workspace and model. A development index does not cover this database.

## 3. Enable Gmail delivery

1. Sign into the sender account. Enable [2-Step Verification](https://myaccount.google.com/signinoptions/two-step-verification) and generate a [Google app password](https://myaccount.google.com/apppasswords) named Strata. If unavailable, check [account eligibility](https://support.google.com/accounts/answer/185833?hl=en).
2. Save the sender address as `GMAIL_USER` and the generated 16 characters without spaces as `GMAIL_APP_PASSWORD`. Use a separate app password for local testing in the ignored root .env.local. EMAIL_PROVIDER is already gmail. No Resend key is required.
3. With local Gmail mode enabled and email preview off, run `npm run check:gmail`. This authenticates without sending mail. For delivery testing use only an authorized inbox. Check signup, one-time verification, welcome, invitation and reset links, sender, expiry and replay rejection. Confirm links use the environment under test.

## 4. Configure sign-in and read-only imports

- [Google Cloud](https://console.cloud.google.com/auth/clients) → Google Auth Platform → Branding and Audience. Add test accounts while in Testing. Create a Web application client. Set the JavaScript origin to `https://strata-workspace-ai.vercel.app`. Add the exact redirect below. Put the same ID in `AUTH_GOOGLE_ID` and `NEXT_PUBLIC_GOOGLE_CLIENT_ID`. Store its secret in `AUTH_GOOGLE_SECRET`.
- For Google imports enable Gmail API and Google Calendar API, request only the implemented read-only scopes when connecting each service and test denial and revocation. [Gmail read access is restricted](https://developers.google.com/workspace/gmail/api/auth/scopes). Complete applicable verification and policy requirements before opening imports to the public.
- [GitHub developer settings](https://github.com/settings/developers) → New OAuth App. Set the homepage to the assigned origin and use the GitHub callback below. Save `AUTH_GITHUB_ID` and `AUTH_GITHUB_SECRET`. Test a private verified email. Use a separate GitHub OAuth app for local or staging tests.

| Provider | Exact authorized redirect |
| --- | --- |
| Google | https://strata-workspace-ai.vercel.app/api/auth/callback/google |
| GitHub | https://strata-workspace-ai.vercel.app/api/auth/callback/github |

For localhost register http://localhost:3000 and the same callback paths under that origin. Never put a wildcard in the redirect list. See [Google redirect rules](https://developers.google.com/identity/protocols/oauth2/web-server) and [GitHub setup](https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/creating-an-oauth-app).

## 5. Connect the remaining services

1. [Google AI Studio](https://aistudio.google.com/apikey) → create a free project key for the Gemini API as `GEMINI_API_KEY`. Check model availability for gemini-3.1-flash-lite and gemini-embedding-001. The configured daily limits are 20 generation calls globally, 5 per user and 100 embeddings. Run a small synthetic brief, introduce a dependency delay and verify the explanation, approval boundary and audit trail. Test semantic retrieval and quota fallback. Do not send private workspace content to a free model without reviewing data terms.
2. [Upstash Redis](https://console.upstash.com/redis) → create a free Redis database near the app. In its REST settings copy the HTTPS endpoint and the read/write REST token into `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`. Mark the token Sensitive. Use a different database for local testing. Never put either credential into Preview or client code. Run `npm run check:redis` from the repository root with local development credentials. It creates one temporary heartbeat and verifies that the same user is absent from a different workspace. Monitor command quotas. Each visible workspace tab sends heartbeats every 40 seconds and polls every 12 seconds. Presence expires after 70 seconds. MongoDB takes over if Redis cannot accept a heartbeat.
3. [Ably](https://ably.com/accounts) → free app → API Keys. Set `ABLY_API_KEY` to a dedicated server key scoped to publish and subscribe on `team:*`. Check [capabilities](https://ably.com/docs/auth/capabilities). Run `npm run check:push` with a local development key to verify two identified WebSocket subscribers. The server publishes only a version number over HTTPS. Each client uses a short-lived subscribe-only token and rechecks board access on refresh. Test two sessions, reconnect, membership removal and denial from another workspace. Use `npm run test:realtime:live` only against a clean local build, with Chrome, a disposable loopback MongoDB URI in the shell and development Ably and Redis credentials in the root .env.local. This opt-in test sends synthetic updates to both providers.
4. [Inngest](https://app.inngest.com/) → Production → event and signing keys. Set `INNGEST_EVENT_KEY` and `INNGEST_SIGNING_KEY` from that same environment. When the approved hostname is reachable, sync https://strata-workspace-ai.vercel.app/api/inngest and confirm the daily 08:00 UTC job and five-minute email queue. Verify retries deliver once. Use a separate test environment for prelaunch jobs. Follow [Inngest deployment protection guidance](https://www.inngest.com/docs/durable-execution/deploying-functions/platforms/vercel). Keep protection enabled.

## 6. Verify before public traffic

- Review the diff and excluded files. From a clean checkout run npm ci, npm run typecheck, npm run lint and npm run build. Use [.github/workflows/ci.yml](.github/workflows/ci.yml) for isolated database, tenant, audit, SMTP and browser tests. Never run destructive fixtures against hosted databases.
- The hosted build runs [preflight](scripts/preflight.mjs) before Next.js. A local `npm run check:release` checks the current environment and can correctly fail with development settings. Do not replace local development values with Production credentials.
- After upload approval, run `npx vercel deploy` from the linked, reviewed root without a production flag. Check the build logs and inspect the [protected preview](https://vercel.com/docs/deployment-protection) while signed in. Verify pages, mobile layout, no browser errors, /api/ready returns 503 offline, /api/workspaces returns 401 and developer login is disabled. A Vercel login page is not an app test.
- For real prelaunch end-to-end checks use a stable protected staging origin with distinct test keys, test database, matching URL variables and OAuth callbacks. Exercise every provider above with consenting testers. Repeat tenant denial, invitation, reset and AI approval tests. Verify no duplicate jobs or cross-tenant results. Keep the offline Preview profile unchanged.
- Only after approval, [stage a production build](https://vercel.com/docs/cli/deploy) with `npx vercel deploy --prod --skip-domain`. This uses live secrets. Confirm protection and inspect logs without triggering deliveries. Never promote the offline preview. Do not assign the public domain until the reviewed production build and staging checks pass.
- At approved cutover promote that staged build, then run `npm run check:hosted -- https://strata-workspace-ai.vercel.app`. Expect ready 200. Repeat real callback, delivery, search, realtime and Inngest checks on the final hostname before inviting users. HTTP readiness alone cannot confirm consent, inbox delivery or jobs.
- Stop rollout on errors. Restore the prior verified production deployment in Vercel or remove public routing on first launch. Pause affected jobs, preserve logs without secrets and investigate before retrying. Code rollback does not reverse database writes or emails.
