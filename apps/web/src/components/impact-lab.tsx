"use client";
import { useState } from "react";
import { simulate, loadByDay, digest } from "@/lib/insights";
import type { Task, Data, Project } from "@/lib/team";
import type { Save } from "./work-forms";
export function ImpactLab({
  tasks,
  p,
  save,
  busy,
  admin,
}: {
  tasks: Task[];
  p: Project;
  save: Save;
  busy: boolean;
  admin: boolean;
}) {
  const dated = tasks.filter((t) => t.due && t.status !== "Done");
  const [id, pick] = useState(""),
    [days, delay] = useState(2);
  const root = dated.find((t) => t.id === id) || dated[0];
  const scene = root ? simulate(tasks, root.id, days) : null;
  const start = Date.parse(root?.due || "");
  const position = (value: string) =>
    (100 * (Date.parse(value) - start)) /
    Math.max(86400000, Date.parse(scene?.after || "") - start);

  return (
    <>
      {admin && (
        <details>
          <summary>Edit project and target</summary>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              void save({
                kind: "editProject",
                project: p.id,
                title: String(f.get("name")),
                body: String(f.get("brief")),
                due: String(f.get("due")),
              });
            }}
          >
            <label>
              Project name
              <input name="name" required defaultValue={p.title} />
            </label>
            <label>
              Brief
              <textarea name="brief" defaultValue={p.body} />
            </label>
            <label>
              Launch target
              <input name="due" type="date" defaultValue={p.due} />
            </label>
            <button disabled={busy}>Save project</button>
          </form>
        </details>
      )}
      <details className="impact-lab">
        <summary>What if a task slips?</summary>
        {root && scene ? (
          <>
            <p>
              Try a delay before telling the team. This preview only moves dependent tasks that run
              out of time.
            </p>
            <div className="pair">
              <label>
                Simulate a delay on
                <select value={root.id} onChange={(e) => pick(e.target.value)}>
                  {dated.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Delay · {days} working {days === 1 ? "day" : "days"}
                <input
                  aria-label="Delay in working days"
                  type="range"
                  min="1"
                  max="15"
                  value={days}
                  onChange={(e) => delay(+e.target.value)}
                />
              </label>
            </div>
            <div className="impact-summary" aria-live="polite">
              <small>Last open deadline</small>
              <h2>
                {scene.before} → {scene.after}
              </h2>
              {scene.changes.length} moving · {scene.unchanged} unchanged{" "}
              {p.due && (
                <b>
                  {" "}
                  · {scene.after > p.due ? "Beyond" : "Within"} target of {p.due}
                </b>
              )}
            </div>
            <div className="schedule-key">
              <small>○ Original</small>
              <small>● Suggested</small>
              <small>Calendar days →</small>
            </div>
            {scene.changes.map((c, i) => (
              <div
                className="impact-row"
                key={c.id}
                style={{ animationDelay: Math.min(i, 6) * 40 + "ms" }}
              >
                <span>
                  {c.title}
                  <small>
                    {i ? "Waits for " : ""}
                    {c.reason}
                  </small>
                </span>
                <div aria-hidden="true" className="date-track">
                  <i
                    style={{
                      left: (c.from ? Math.max(0, position(c.from)) : position(c.to)) + "%",
                      width:
                        position(c.to) -
                        (c.from ? Math.max(0, position(c.from)) : position(c.to)) +
                        "%",
                    }}
                  />
                </div>
                <span>
                  {c.from || "Unscheduled"} → {c.to}
                </span>
              </div>
            ))}
            <p>
              Monday to Friday, with a one-workday handoff. Sending creates an update and a review
              request. Only approval changes the dates.
            </p>
            <button
              className="primary"
              disabled={busy}
              onClick={() =>
                save({
                  kind: "message",
                  project: p.id,
                  task: root.id,
                  body:
                    "Schedule scenario for " +
                    root.title +
                    " · " +
                    days +
                    " working days later. Please review.",
                  until: scene.until,
                })
              }
            >
              Send scenario for review
            </button>
          </>
        ) : (
          <p>Set a deadline on an open task to compare scenarios.</p>
        )}
      </details>
    </>
  );
}
export function Pulse({
  data,
  person,
  source,
  url,
  admin,
  ai,
}: {
  data: Data;
  person: (id: string) => string;
  source: (id: string) => void;
  url: string;
  admin: boolean;
  ai: boolean;
}) {
  const report = digest(data, Date.now()),
    groups = loadByDay(data.tasks);
  const [history, set] = useState<
      {
        day: string;
        metrics: string[];
        summary?: string;
        sources: { id: string; text: string }[];
      }[]
    >([]),
    [status, show] = useState(""),
    [busy, wait] = useState(false);
  const [enabled, toggle] = useState(false);
  async function request(mode: string) {
    wait(true);
    show("");
    try {
      const r = await fetch(url.replace(/board$/, "reports"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode }),
      });
      if (!r.ok) throw Error();
      const v = await r.json();
      set(v.reports);
      toggle(v.enabled);
      show(v.message || "");
    } catch {
      show("Could not load reports. Check your access and try again.");
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <section>
        <small>Last seven days</small>
        <h2>Weekly review</h2>
        <p>{report.metrics.join(" · ")}</p>
        {report.sources.map((s) => (
          <button className="line" key={s.id} onClick={() => source(s.id)}>
            {s.text} ↗
          </button>
        ))}
        <div className="actions">
          <button disabled={busy} onClick={() => request("list")}>
            Past reports
          </button>
          {admin && (
            <button disabled={busy} onClick={() => request("save")}>
              Save weekly snapshot
            </button>
          )}
        </div>
        {ai && admin && (
          <details
            onToggle={(e) => {
              if (e.currentTarget.open) void request("list");
            }}
          >
            <summary>Optional AI summaries</summary>
            <p>
              When enabled, weekly snapshots share summary counts and up to six recent updates with
              Google&apos;s AI service, which may use free-tier inputs to improve its products. Only
              enable with team permission. Automatic weekly runs aren&apos;t switched on yet.
            </p>
            <button disabled={busy} onClick={() => request(enabled ? "disable" : "enable")}>
              {enabled ? "Turn off AI summaries" : "Allow weekly AI summaries"}
            </button>
          </details>
        )}
        <p role="status">{busy ? "Loading…" : status}</p>
        {history.map((h) => (
          <details key={h.day}>
            <summary>{h.day}</summary>
            <p>{h.metrics.join(" · ")}</p>
            {h.summary && <p>AI summary · {h.summary}</p>}
            {h.sources.map((s) => (
              <button key={s.id} className="line" onClick={() => source(s.id)}>
                {s.text} ↗
              </button>
            ))}
          </details>
        ))}
      </section>
      <section>
        <h2>Deadline collisions</h2>
        <p>
          Multiple open tasks assigned to one person on the same day. Check their effort before
          reassigning.
        </p>
        {groups.length ? (
          groups.map((g) => (
            <div key={g[0]!.id}>
              <small>
                {person(g[0]!.owner)} · {g[0]!.due}
              </small>
              <div className="actions">
                {g.map((t) => (
                  <button key={t.id} onClick={() => source(t.id)}>
                    {t.title}
                  </button>
                ))}
              </div>
            </div>
          ))
        ) : (
          <p>No overlapping assignments.</p>
        )}
      </section>
    </>
  );
}
