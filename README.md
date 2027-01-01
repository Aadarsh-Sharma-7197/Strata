# Strata · Team workspace

Connect a task discussion to an explainable schedule change. Start with [the three-minute demo](docs/interview.md) or see [release status and configuration](docs/release-candidate.md).

[![Scenario preview](docs/review/scenario-desktop-1440.png)](docs/interview.md)

## Run locally

Use Node.js 22 and npm ci. Set MONGODB_URI, MONGODB_DB_NAME, AUTH_SECRET and NEXT_PUBLIC_APP_URL in an untracked .env.local. Use a development database. Start with npm run dev and open http://localhost:3000/signup. OAuth, model calls and hosted push are optional. For an isolated demo, use local_dev, fixture mode, and no provider credentials. Keep dev identities off outside the local sample tests.

## Project planning archive


**Planning edition · 04**  
**Current budget** — $0 for development and a personal, non-commercial demonstration. The [free-tier plan](docs/planning/00-free-tier.md) takes precedence over later pilot and infrastructure recommendations.  
**Infrastructure** — Next.js on Vercel with MongoDB Atlas for application data, text and vector search. Use managed realtime, workflows and private file storage. Docker and an AWS account are optional.
**Product promise** — When a teammate says something slipped, show what that changes, how we know, and who can decide what happens next.

| Read in order | Decision it supports |
|---|---|
| [01 · Product and competitive research](docs/planning/01-product.md) | Who to serve, where to compete, what to build first |
| [02 · Launch scenario and interaction design](docs/planning/02-experience.md) | What the team sees, what the video must prove, how the UI behaves |
| [03 · Engineering blueprint](docs/planning/03-engineering.md) | How to build and secure the system, including AI, search and integrations |
| [04 · Delivery and release tests](docs/planning/04-delivery.md) | What ships when, how to measure it, what blocks release |

## Design review

Start with the [offline launch study](docs/planning/launch-study.html). Switch the API handoff from March 9 to March 8, select any of five layers or start the guided tour.

- [05 · Timestamped film analysis and visual tokens](docs/planning/05-reference.md)
- [06 · Motion design and the ten transition ideas](docs/planning/06-motion.md)
- [07 · Workspace screens, responsive states and review gates](docs/planning/07-screens.md)

## The decision in one minute

Build for product and engineering leads coordinating a launch across several teams. Start with one complete workflow in a real multi-user workspace. A lead pastes a rough brief, reviews a proposed plan and commits it. An engineer reports a delay in a project thread. The workspace previews the impact on dependent tasks while preserving the original commitments. A lead accepts or rejects an exact change set. Both people see the result and can inspect its history.

**The centerpiece is the impact review.** Every forecast should answer four questions at a glance. What changed? What depends on it? What stays safe? What happens if I approve?

Treat the rest of the product as connected ways to supply or inspect evidence. A meeting can supply a decision, a pull request can corroborate it, search can find the original commitment, and a weekly update can explain the difference.

## Working agreement

- Prove this workflow before expanding to a full suite. Use synthetic launch data and real persistence for the demonstration.
- Keep committed dates, forecasts and suggestions distinct everywhere. Only approved writes change the official plan.
- Make permission checks and action history part of the first database migration.
- Start with 1,000 synthetic objects. Reserve the 100,000-object benchmark for a separately provisioned test. Report latency, relevance, freshness and isolation together.
- Review the proposed styling, interaction study and screen plans before preparing the Antigravity prompt. Branding remains open.

This is a proposed design for an empty workspace. No application, benchmarks, live integrations or user-study results are represented as complete.

## Ask Strata

See the [signed-in assistant guide](ASSISTANT.md) for the architecture, approval safeguards, sample workflow and verification limits.
