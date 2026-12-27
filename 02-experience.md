# 02 / Launch scenario and interaction design

[Guide](README.md) · [Engineering →](03-engineering.md)

## 1. A launch the viewer can follow

Use a fictional team shipping **Guest Checkout**. Project time is America/New_York, Monday through Friday, no holidays in this fixture. The demo clock is Monday, March 1, 2027. All dates below are in March. The release milestone happens at the end of the final QA day. No deployment lead time is assumed.

**Paste this brief**

> Need guest checkout out by Fri Mar 12 for the partner campaign. Mina thinks checkout API ready Wed 3rd. Jon needs two days to wire the UI once that's real, then give Pri two days for regression. Can we skip accounts for now? Marketing copy by the 5th, Alex has it. Need rollback instructions too, no idea who owns that. Please don't forget mobile Safari. Someone said we already have a checkout test ticket.

The planner should propose an API handoff, UI integration, regression with Safari acceptance criteria, marketing copy and a release milestone. It should flag the existing test ticket for comparison. Keep the account requirement open. Ask about the rollback owner and whether it gates release. Do not imply that the brief answered either question.

**Human review** — The lead links the existing regression ticket, assigns rollback notes to Mina for March 9, confirms they gate release and records account creation as out of scope. They confirm the copy and rollback tracks are independent of the API. They approve the baseline. These are explicit fixture decisions. In a recording, show the choices or label a time cut.

**The triggering message**, in the API task thread from Mina on March 2

> Checkout API won't be ready Wednesday. The partner sandbox is down. Earliest handoff is Tuesday March 9.

| Work | Hard predecessor | Committed finish | Earliest revised finish | Interpretation |
|---|---|---|---|---|
| API handoff | None | Wed 3 | Tue 9 | Four working days later, pending confirmation |
| UI integration | API | Fri 5 | Thu 11 | Wed 10 and Thu 11 |
| Regression | UI | Tue 9 | Mon 15 | Fri 12 and Mon 15, skipping the weekend |
| Marketing copy | None | Fri 5 | Fri 5 | Independent |
| Rollback notes | None | Tue 9 | Tue 9 | Independent, still required |
| Release | Regression, copy, rollback | Fri 12 | Mon 15 | Three days of buffer consumed, one working day late |

**Headline** — “Guest Checkout may miss Friday by 1 working day.”

**Supporting text** — “Mina expects the API on Mar 9. Integration and regression need four working days. Earliest release is Mon, Mar 15. Copy and rollback notes are unchanged.”

**Review choices**

- **Review 4 date changes** opens API, UI, regression and release rows with old and proposed dates. A separate final button reads **Approve 4 date changes**. Preserve the original baseline in history.
- **Keep Mar 12 as target** leaves all commitments intact, retains the warning and offers a draft request for a recovery estimate. Sending it requires its own approval.
- **Explore an earlier handoff** previews an API delivery on Mon 8. UI finishes Wed 10, QA Fri 12 and launch has zero buffer. Label this as a scenario until Mina confirms. Never shorten QA silently.
- **Wrong task** lets the user relink or dismiss with a reason. Recompute affected paths. Preserve the correction in history.

**Counterexamples to rehearse** — “If the API slips to Tuesday, what breaks?” opens a hypothetical preview only. “The API is fine, it's the analytics endpoint” retracts the original signal when confirmed by the source owner. A correction before approval invalidates the pending diff. A correction after approval creates a new review. Two engineers disagreeing produces a request for clarification.

## 2. Video storyboard · 90 seconds

| Time | On screen | What the viewer learns |
|---|---|---|
| 0–8s | Lead opens a new release and pastes the brief | The input really is messy |
| 8–23s | Draft appears beside highlighted phrases. Resolve duplicate, missing owner and open scope. Show approved baseline. | Humans supply missing decisions |
| 23–33s | Timeline shows three days of buffer. Switch to Mina's second session and post the delay. | The only new input is a message |
| 33–49s | Lead sees one risk arrive live. Open Mina's quote, follow the API → UI → QA → release path. | No manual downstream edits |
| 49–62s | Toggle baseline and forecast. Show the weekend, unaffected copy and rollback, and Monday release. | The arithmetic is inspectable |
| 62–74s | Preview March 8, return to March 9, inspect four changes and approve. | Scenarios are safe to explore |
| 74–84s | Both sessions reflect the new plan. Open history showing message, reviewer, diff and result. | The write is real and accountable |
| 84–90s | Search “Why did checkout move?” and open the cited decision. | The team can recover context later |

Record two real sessions against the same database. Use a resettable seed and a named demo clock. Keep full uncut proof available. Label any replay or edited wait. Do not display a speed metric measured from edited footage. Record a second run with “two days late” to demonstrate that buffer can absorb a slip.

## 3. Information architecture

The main navigation holds **Today, Inbox, Projects, Meetings, Docs** and global search. Project context holds **Overview, Work, Timeline, Discussion, Decisions, Activity**. Put approvals in a filtered Inbox and link directly from affected work. Put integrations, members, privacy, usage and audit under workspace settings. Avoid duplicate destinations with independent state.

| Surface | Primary content and interaction | Important edge state |
|---|---|---|
| First run | Create workspace, select time zone and workweek, invite a teammate or try an isolated sample, start from brief | A skipped integration never blocks a project |
| Today | Personal handoffs, decisions waiting on me, upcoming deadlines, changed risks ordered by urgency | Show last sync and a useful next action when caught up |
| Project overview | Target, earliest forecast, responsible lead, open decisions and latest changes | “Estimate missing” with link to the task |
| Work | Fast table with inline title, owner, status, estimate, due date and blockers. Saved filters and optional grouped board | Keyboard move alternative, conflict comparison, undo for permitted edits |
| Task detail | Stable deep link, description, acceptance criteria, dependency links, comments and PR evidence | Deleted source placeholder, pending comments and retry |
| Timeline | Baseline outline, forecast fill, labeled dependency arrows, today marker and explicit buffer | Highlight selected path only. Accessible ordered list for dense paths |
| Discussion | Threaded project messages, task references, mentions, typing and nearby participants | Local pending state, reconnect notice and duplicate-safe resend |
| Impact review | Source excerpt, conditional assumption, ordered path, safe work, scenarios, change table and final approval | Stale review disables approval and offers refresh with differences |
| Meeting detail | Audio position, searchable transcript, decisions and candidate actions aligned to segments | Uncertain speaker, transcription failure and partial extraction remain editable |
| Docs and decisions | Versioned editor, backlinks, linked tasks, author and superseded decisions | Preserve unsaved draft on conflict. Show competing revisions |
| Search | One input, project/type/person/time filters, grouped results, highlighted excerpt, optional cited answer | Distinguish no matches, stale index and unavailable semantic service |
| Inbox | Grouped incidents, direct mentions, deadlines, approvals, digest controls and snooze | Acknowledging a risk does not resolve it |
| Settings and audit | Access preview, connector scopes, last successful sync, retention controls, filterable run history | Revoked access removes content and disables stale actions |

## 4. Interaction and visual quality contract

This is a provisional layout specification. The reference video will determine the visual direction.

- **Desktop** — At 1440px test a 224px navigation rail, flexible content and a 400px inspector. Keep the selected task and scroll position when closing the inspector. Open full-page review when a diff needs more width. Make every view shareable with a permission-checked URL.
- **Tablet and mobile** — Collapse the rail first. Below 768px use a full-screen detail view, stacked before/after values and a chronological path list. Keep approval reachable without obscuring the last row. Test 360, 390, 768, 1024, 1440 and 1920px, plus zoom and text resizing.
- **Hierarchy** — Put the decision and date first, supporting evidence second, operational metadata last. Reserve stronger color for actual risk or required action. Use labels, icons and line styles together. Align dates and durations with tabular numerals.
- **Controls** — Command menu via Ctrl/Cmd+K, visible search alternative, Escape to close with focus restored, predictable tab order, range selection for tables and explicit cancel for long operations. Destructive or approval actions never run from an unreviewed shortcut.
- **Feedback** — A local comment appears instantly as pending. A committed action appears only after server acknowledgement. Use skeletons with stable dimensions, progress for long runs and actionable errors that preserve input. A live update must not steal focus or reorder the row being edited.
- **Motion** — Animate the changed section of the path once. Avoid repeating attention effects. Support reduced motion and announce meaningful state changes to assistive technology.
- **Accessibility** — Target [WCAG 2.2 AA](https://www.w3.org/TR/WCAG22/). Include visible unobscured focus, keyboard alternatives to dragging, non-color cues, transcript access, contrast checks and manual screen-reader testing. Aim for 44px touch controls.

## 5. What to extract from the Dribbble video

Create a timestamped inventory of shell, grid, type scale, spacing, color roles, borders, elevation, icon treatment, hover, transitions, easing and navigation behavior. For each observed detail record its applicable product screen, accessibility adjustment and whether it is directly observed or inferred.

First design the project timeline, impact review and brief review with real fixture copy. Stress-test long names, 50 affected tasks, no data, loading, offline, permission loss and stale approvals before extending the system. Obtain agreement on those screens and tokens before producing the Antigravity build instructions. Keep the brand and assets original.
