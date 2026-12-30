"use client";
import { PendingRows } from "./workspace-loading";
import { useState } from "react";
type Item = {
  _id: string;
  operation: string;
  actor: string;
  started: string;
  state: string;
  status?: number;
  consent?: boolean;
  version?: number;
  target?: string;
};
export function RunHistory({
  id,
  members,
}: {
  id: string;
  members: { id: string; name: string }[];
}) {
  const [rows, set] = useState<Item[]>([]),
    [status, tell] = useState("");
  async function refresh() {
    tell("Loading…");
    try {
      const r = await fetch("/api/workspaces/" + encodeURIComponent(id) + "/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "activity" }),
      });
      if (!r.ok) throw Error();
      const { runs } = await r.json();
      set(runs);
      tell(runs.length ? "Latest " + runs.length + " operations" : "No recorded operations yet.");
    } catch {
      set([]);
      tell("Activity unavailable. Check your permissions and retry.");
    }
  }
  return (
    <section>
      <h2>AI and approval activity</h2>
      <button disabled={status === "Loading…"} onClick={refresh}>
        {rows.length ? "Refresh activity" : "Load activity"}
      </button>
      <p role="status">{status}</p>
      {status === "Loading…" && !rows.length && <PendingRows />}
      {rows.map((r) => (
        <details key={r._id}>
          <summary className="line">
            <span>
              {r.operation} · {r.state}
            </span>
            <small>{new Date(r.started).toLocaleString()}</small>
          </summary>
          <p>
            {members.find((m) => m.id === r.actor)?.name ||
              (r.actor === "system" ? "Strata" : "Former member")}{" "}
            {r.consent !== undefined &&
              (r.consent ? " · Sharing approved" : " · Sharing not approved")}{" "}
            {r.version !== undefined && " · Revision " + r.version}{" "}
            {r.status && " · HTTP " + r.status}
          </p>
          <small>
            Run {r._id}
            {r.target && " · Proposal " + r.target}
          </small>
        </details>
      ))}
    </section>
  );
}
