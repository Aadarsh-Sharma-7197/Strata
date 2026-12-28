"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ToggleSquash } from "@strata/ui";

export default function NotificationPreferencesPage() {
  const params = useParams<{ workspaceId: string }>();
  const [risk, setRisk] = useState(true);
  const [deadlines, setDeadlines] = useState(true);
  const [mentions, setMentions] = useState(true);
  const [digest, setDigest] = useState(false);
  const [saved, setSaved] = useState<string | null>(null);

  const storageKey = "strata-preferences:" + params.workspaceId;
  useEffect(() => {
    try {
      const data = JSON.parse(localStorage.getItem(storageKey) ?? "{}");
      setRisk(data["Risk alerts"] ?? true);
      setDeadlines(data["Deadline reminders"] ?? true);
      setMentions(data["Direct mentions"] ?? true);
      setDigest(data["Weekly digest"] ?? false);
    } catch {
      setSaved("Preferences unavailable in this browser.");
    }
  }, [storageKey]);
  const update = (label: string, setter: (v: boolean) => void, next: boolean) => {
    try {
      const data = JSON.parse(localStorage.getItem(storageKey) ?? "{}");
      localStorage.setItem(storageKey, JSON.stringify({ ...data, [label]: next }));
    } catch {
      setSaved("Unable to save. Enable browser storage and retry.");
      return;
    }
    setter(next);
    setSaved(`${label} ${next ? "enabled" : "disabled"}.`);
  };

  return (
    <div className="max-w-[760px] space-y-6">
      <Link
        href={`/w/${params.workspaceId}/settings`}
        className="inline-block font-mono text-[12px] uppercase text-muted hover:text-ink"
      >
        ← Back to settings
      </Link>
      <div>
        <span className="font-mono text-[11px] uppercase text-muted">
          Quiet hours 21:00–08:00 America/New_York
        </span>
        <h1 className="mt-1 text-[30px] font-normal tracking-[-0.035em] text-ink">
          Notification preferences
        </h1>
      </div>

      <p className="text-sm text-muted">
        Local preview · Preferences are saved on this browser only.
      </p>

      <div className="divide-y divide-rule border border-rule bg-paper px-5 py-2">
        <ToggleSquash
          checked={risk}
          onChange={(v) => update("Risk alerts", setRisk, v)}
          label="Schedule risk alerts"
          description="Grouped in-app notice when a message shifts a critical-path forecast"
        />
        <ToggleSquash
          checked={deadlines}
          onChange={(v) => update("Deadline reminders", setDeadlines, v)}
          label="Deadline reminders"
          description="1 working day before handoff and overdue notices"
        />
        <ToggleSquash
          checked={mentions}
          onChange={(v) => update("Direct mentions", setMentions, v)}
          label="Direct mentions"
          description="When a teammate @mentions you in a task thread"
        />
        <ToggleSquash
          checked={digest}
          onChange={(v) => update("Weekly digest", setDigest, v)}
          label="Opt-in weekly health digest"
          description="Deferred outbound email — manually triggered in-app on free tier"
        />
      </div>
      <div role="status">{saved}</div>
    </div>
  );
}
