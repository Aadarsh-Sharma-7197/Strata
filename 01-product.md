# 01 / Product and competitive research

[Guide](README.md) · [Experience →](02-experience.md)

## 1. Choose the first customer

**Initial hypothesis** — A software team of 8–50 people with several parallel release tracks, shared deadlines and frequent changes discussed in chat. The product lead owns commitments. Engineering owns estimates. QA needs reliable handoffs. A stakeholder wants a defensible answer about launch readiness.

| Person | Question at the moment of use | Successful outcome |
|---|---|---|
| Product lead | Can we still promise Friday? | Sees the limiting path, trade-offs and an approval decision in under a minute |
| Engineer | I already explained the delay. Must I update five tickets? | Posts once, confirms the reference if ambiguous, sees the correct downstream forecast |
| QA lead | When can I actually start? | Sees the dependency, earliest start and whether a change was committed |
| Stakeholder | Why did the launch move? | Opens a concise, permitted history with links to the decision |
| Workspace administrator | What did the agent read and change? | Inspects run metadata, authorization, approvals and outcomes without gaining private content access |

The first adoption path is a single new release project. Let a team try one milestone with a pasted brief and optional repository connection. Requiring a full company migration would make the initial experiment much harder.

## 2. What existing products already do

This desk review uses first-party product pages and documentation. It establishes advertised capabilities. It does not establish their accuracy, speed or limitations in a customer deployment. The final column is our design judgment.

| Reference | Documented capability | Decision for this project |
|---|---|---|
| [Linear AI](https://linear.app/ai) and [project updates](https://linear.app/docs/initiative-and-project-updates) | Issues from conversations, duplicate suggestions, risk checks, reviewable updates and recurring workflows | Closest initial comparison. Match fast task entry. Test whether a source-linked path and a reversible decision make a launch review faster. |
| [Asana Timeline](https://help.asana.com/s/article/managing-tasks-and-dependencies-with-timeline?language=en_US) and [Smart Status](https://help.asana.com/s/article/smart-status) | Dependency date shifting, buffer options and AI-assisted status reporting | Date propagation alone is familiar. Show exactly how much buffer was consumed before asking for a change. |
| [Notion Enterprise Search](https://www.notion.com/help/enterprise-search) and [meeting consent controls](https://www.notion.com/releases/2026-03-12) | Search across connected sources and configurable meeting transcription notices | Make source navigation and recording consent visible. Preserve the exact transcript segment behind an action. |
| [Atlassian Rovo skills](https://support.atlassian.com/rovo/docs/chat-actions/) and [Slack integration](https://support.atlassian.com/rovo/docs/using-the-atlassian-rovo-slack-app/) | Contextual answers and tools that typically request confirmation, with automation exceptions | Bind approval to exact object versions, show the diff and record execution results. |
| [ClickUp Brain](https://help.clickup.com/hc/en-us/articles/31521204059415-Generate-a-project-update-with-Brain) | AI-generated project updates | Build the weekly report from changes and decisions already captured. Let readers verify each material claim. |

**Bet to validate** — A lead will trust a forecast more when it shows the original statement, the dependency calculation, the unaffected work and the exact proposed edits together. Avoid claims of exclusivity or market leadership until comparative testing supports them.

## 3. Product boundaries

| Capability | First complete release behavior | Deferred expansion |
|---|---|---|
| Projects and tasks | Milestones, one accountable owner, watchers, status, estimates, due dates, hard dependencies, related links, list and timeline | Portfolio capacity planning, arbitrary workflow builder |
| Collaboration | Project threads, contextual comments, mentions, reactions, presence, unread position and reconnect | General-purpose messaging, calls, external Slack ingestion |
| Docs | Versioned brief, decision notes, typed links, safe rendering, revision comparison and conflict handling | Simultaneous rich-text editing and public publishing |
| Meetings | Authorized audio upload or transcript import, speaker correction, timestamped review, approved decisions and tasks | Automated meeting attendance and live transcription |
| Search | Ranked lexical and semantic results with filters, supporting excerpts and optional cited answers | Federated searching of every connected provider |
| Intelligence | Plan drafts, delay signals, impact analysis, duplicate candidates, meeting extraction and weekly drafts | Autonomous rescheduling, staffing optimization |
| Integrations | Selected GitHub repositories, selected Google Calendar events, intentional email import and opt-in digest | Broad mailbox sync, outbound agent replies, external ticket mutations |
| Administration | Tenant membership, project access, integration health, usage, audit trail, retention and export | Enterprise provisioning, custom policy language, multi-region operation |

## 4. Rules that make the workspace coherent

1. A task has one canonical record. A meeting action becomes a link to that task once accepted. A duplicate suggestion never creates a second open task by itself.
2. A message is a claim. An owner can correct it. A schedule calculation is conditional on that claim. The approved baseline is durable.
3. A merged pull request is evidence of progress. It does not prove QA passed or a release shipped.
4. A missing estimate is visible uncertainty. Never fill it silently, infer an assignee from a mention alone or treat silence as approval.
5. Show why an alert matters. Group repeated evidence for the same incident. Resolve or retract the alert when its premise changes.
6. A source visible to one person cannot become a shared summary by accident. Produce shared suggestions only from evidence visible to their whole intended audience.

## 5. Test the positioning before committing to breadth

Recruit five leads and five contributors from at least three teams. Ask each to reconstruct the last real release slip using redacted examples. Capture the tools opened, handoffs missed, time spent, and who had authority to change dates. Obtain consent for research and use synthetic data in the prototype.

Then run a counterbalanced comparison. Give each lead two equivalent launches, one in their usual workflow and one in this product. Swap order and scenario for alternating participants. Ask them to identify affected tasks, identify a safe branch, explain the date and decide whether to commit. Score against the known graph, track time and record accidental edits. Avoid coaching during the task.

**Pilot thresholds** — At least four of five leads correctly explain the path and recognize the difference between forecast and commitment. Median completion under 60 seconds and at least 30% faster than their baseline, with no increase in errors. At least four contributors can correct a mistaken signal unaided. Treat this as directional evidence and repeat with a larger group before making marketing claims.

**North star** — Fraction of verified material blockers reviewed by an authorized lead before the next affected handoff. Use a weekly human review of release notes and missed handoffs to include blockers the detector missed. Track time to review, false alarms per project, rejected proposals, manual date edits per incident and reversals alongside it. A rise in approvals alone says little about quality.

If people distrust the path, improve source matching and estimation first. If they understand it but refuse another task tracker, test read-only impact reviews over imported projects before expanding the native editor.
