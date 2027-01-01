"use client";
import { useState } from "react";
const categories = {
  deadline: "Due today",
  approval: "Schedule decisions",
  weekly: "Weekly health report",
};
export function MailSettings({ id }: { id: string }) {
  const [prefs, set] = useState<Record<string, boolean>>(),
    [status, tell] = useState(""),
    [busy, wait] = useState(false);
  async function update(settings?: Record<string, boolean>) {
    const previous = prefs;
    if (settings) set(settings);
    wait(true);
    tell("");
    try {
      const response = await fetch("/api/workspaces/" + encodeURIComponent(id) + "/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "email", settings }),
      });
      if (!response.ok) throw Error();
      const result = await response.json();
      set(result.settings);
      tell(
        (settings ? "Saved. " : "") + (result.enabled ? "" : "Scheduled email is not configured."),
      );
    } catch {
      set(previous);
      tell("Unable to load or save preferences. Please retry.");
    } finally {
      wait(false);
    }
  }
  return (
    <details
      onToggle={(e) => {
        if (e.currentTarget.open && !prefs && !busy) void update();
      }}
    >
      <summary>Email preferences</summary>
      <p>
        Choose which updates to receive for this workspace. Account security emails are separate.
      </p>
      {prefs &&
        Object.entries(categories).map(([key, label]) => (
          <label key={key} className="line">
            {label}
            <input
              className="preference-switch" type="checkbox"
              disabled={busy}
              checked={prefs[key] !== false}
              onChange={(e) => void update({ ...prefs, [key]: e.target.checked })}
            />
          </label>
        ))}
      <span role="status">{busy ? "Updating…" : status}</span>
    </details>
  );
}
