# AI Operating System for Teams

**Planning edition · 03**  
**Current budget** — $0 for development and a personal, non-commercial demonstration. The [free-tier plan](00-free-tier.md) takes precedence over later pilot and infrastructure recommendations.  
**Infrastructure** — Next.js on Vercel with MongoDB Atlas for application data, text and vector search. Use managed realtime, workflows and private file storage. Docker and an AWS account are optional.
**Product promise** — When a teammate says something slipped, show what that changes, how we know, and who can decide what happens next.

| Read in order | Decision it supports |
|---|---|
| [01 · Product and competitive research](01-product.md) | Who to serve, where to compete, what to build first |
| [02 · Launch scenario and interaction design](02-experience.md) | What the team sees, what the video must prove, how the UI behaves |
| [03 · Engineering blueprint](03-engineering.md) | How to build and secure the system, including AI, search and integrations |
| [04 · Delivery and release tests](04-delivery.md) | What ships when, how to measure it, what blocks release |

## The decision in one minute

Build for product and engineering leads coordinating a launch across several teams. Start with one complete workflow in a real multi-user workspace. A lead pastes a rough brief, reviews a proposed plan and commits it. An engineer reports a delay in a project thread. The workspace previews the impact on dependent tasks while preserving the original commitments. A lead accepts or rejects an exact change set. Both people see the result and can inspect its history.

**The centerpiece is the impact review.** Every forecast should answer four questions at a glance. What changed? What depends on it? What stays safe? What happens if I approve?

Treat the rest of the product as connected ways to supply or inspect evidence. A meeting can supply a decision, a pull request can corroborate it, search can find the original commitment, and a weekly update can explain the difference.

## Working agreement

- Prove this workflow before expanding to a full suite. Use synthetic launch data and real persistence for the demonstration.
- Keep committed dates, forecasts and suggestions distinct everywhere. Only approved writes change the official plan.
- Make permission checks and action history part of the first database migration.
- Start with 1,000 synthetic objects. Reserve the 100,000-object benchmark for a separately provisioned test. Report latency, relevance, freshness and isolation together.
- Reserve styling, brand, motion and final layout decisions for review of the supplied Dribbble video. The next deliverable after that review is the staged Antigravity development prompt.

This is a proposed design for an empty workspace. No application, benchmarks, live integrations or user-study results are represented as complete.
