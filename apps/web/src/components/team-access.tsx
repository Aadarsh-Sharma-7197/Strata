"use client";
import { useState, useEffect } from "react";
import type { Member } from "@/lib/team";
export function TeamAccess({ id, members }: { id: string; members: Member[] }) {
  const url = "/api/workspaces/" + id + "/members";
  const [links, set] = useState<{ id: string; email: string }[]>([]),
    [error, fail] = useState(""),
    [busy, wait] = useState(false);
  useEffect(() => {
    fetch(url)
      .then((r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then((v) => set(v.links))
      .catch(() => fail("Refresh to load invitations."));
  }, [url]);
  async function change(id: string, op: string, label: string) {
    if (!confirm(label + "? This changes workspace access immediately.")) return;
    wait(true);
    try {
      const res = await fetch(url, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, op }),
      });
      if (!res.ok) throw Error();
      location.reload();
    } catch {
      fail("Unable to change access. Refresh to check your permissions.");
      wait(false);
    }
  }
  return (
    <details>
      <summary>Manage access and invitation links</summary>
      <p>
        Only the owner can change roles. Admins can approve dates and invite members. Removing
        someone keeps their work.
      </p>
      <fieldset disabled={busy}>
        {members
          .filter((m) => m.role !== "owner")
          .map((m) => (
            <div className="actions" key={m.id}>
              <b>{m.name}</b>
              <button
                onClick={() =>
                  change(m.id, m.role === "admin" ? "member" : "admin", "Change role for " + m.name)
                }
              >
                {m.role === "admin" ? "Make member" : "Make admin"}
              </button>
              <button onClick={() => change(m.id, "remove", "Remove " + m.name)}>Remove</button>
            </div>
          ))}
        {links.map((l) => (
          <div className="line" key={l.id}>
            {l.email}
            <button onClick={() => change(l.id, "revoke", "Revoke invitation for " + l.email)}>
              Revoke link
            </button>
          </div>
        ))}
        {!links.length && <p>No pending invitations.</p>}
      </fieldset>
      {error && <p role="alert">{error}</p>}
    </details>
  );
}
