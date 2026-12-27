# $0 development and demonstration plan

[Guide](README.md) · [Architecture](03-engineering.md) · [Later pilot tests](04-delivery.md)

Assume a personal, non-commercial portfolio demo with synthetic data. Use free plans without billing, paid trials, automatic upgrades or paid fallback models. Verify the account's actual plan, eligibility and available quota before connecting each service. If a free option is unavailable, use the fallback below. Any spend requires a separate decision.

## What to connect

| Need | First choice | Limit and fallback |
|---|---|---|
| Hosting | [Vercel Hobby](https://vercel.com/pricing) on its included domain | Personal, non-commercial use. Run locally if ineligible or capped. Reassess before company use. |
| Identity | [Auth.js](https://authjs.dev/) with GitHub sign-in | Keep memberships in Atlas. Use local test identities only in development. |
| Database | [MongoDB Atlas Free](https://www.mongodb.com/docs/atlas/reference/free-shared-limitations/) | 0.5 GB. Use one cluster, tenant-scoped data and a resettable seed. Keep previews away from the demo database. |
| Search | [Atlas search indexes](https://www.mongodb.com/docs/search/deployment/feature-compatibility/?deployment-type=atlas) | Three combined search/vector indexes. Use one text and one vector index on chunks. Reserve the third for migrations. Exact task-key lookup uses a regular index. |
| Live updates | [Ably Free](https://ably.com/pricing) | Up to 500 monthly active users. Start with two sessions. Fall back to manual refresh and mark presence unavailable. |
| Workflows | [Inngest Free](https://www.inngest.com/pricing) | 50,000 executions per month. Runs and steps count. Prefer events over frequent polling. Keep pending jobs in Atlas during outages. |
| AI | Optional [Gemini free-tier models](https://ai.google.dev/gemini-api/docs/pricing) for eligible private developer testing | Use synthetic text only. Check current model availability and rate limits. Provide labeled fixture replay and manual editing when disabled. |
| Files | Transcript paste first. Optional [private Vercel Blob](https://vercel.com/docs/vercel-blob/usage-and-pricing) later | Hobby includes 1 GB-month storage. Avoid storing recordings for the first demo. |

## Keep the first release small

1. Seed two workspaces, two browser sessions and 1,000 synthetic records total. Measure actual database and index growth before increasing the seed. Reserve space for audit history, revisions and vectors. Pause bulk imports at 70% of storage capacity.
2. Run the real task graph, scenario calculator, permission checks, approval transaction and audit history whether AI is available or disabled. Demo the original March 9 handoff and a changed March 8 date. A fixture can supply a saved extraction for known inputs only. Label it as replay. Unrecognized input goes to manual review.
3. Default public demos to fixture mode with no paid API credentials. For genuine live AI testing, allow only eligible users and supported regions. [Google's API terms](https://ai.google.dev/gemini-api/terms) restrict availability, require paid services for clients offered to users in the EEA, Switzerland or UK, and describe unpaid data use. Never send confidential project content to this test integration.
4. Enforce server-side quotas per user and globally in Atlas. Start with 20 generation requests per day across the demo, a separate capped embedding queue and bounded input sizes. Honor lower provider quotas. Stop on quota exhaustion, disable automatic paid failover and show when semantic results have fallen back to text.
5. Use in-app notifications, imported sample events and platform logs. Defer Redis, transactional email, paid monitoring, always-on ingestion and hosted audio processing. Use manually triggered weekly summaries until scheduling is needed.
6. Before recording, check quotas and run the demo with AI disabled, a disconnected realtime client and a duplicate approval. Export the synthetic fixture and keep reset scripts in version control. Do not rely on free-tier backups for important data.

## Proof and upgrade decision

Report measured demo results with the actual object count, chunk count, model mode and latency. The 100,000-object benchmark, production recovery targets and high-concurrency tests in the delivery plan remain future gates. Do not run saturation tests against shared free services. Revisit hosting eligibility, storage, data processing terms and backups before admitting real teams. No upgrade is authorized by this plan.
