"use client";
import {
  LayoutDashboard,
  ListChecks,
  CalendarDays,
  Sparkles,
  MessageSquare,
  CheckCheck,
  History,
} from "lucide-react";
import { QuickActions } from "./lens";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { StatusPill } from "@strata/ui";
import { humanTimezone } from "@/lib/ux-copy";

export function ProjectTabs({
  workspaceId,
  projectId,
  projectName,
  timezone,
  signalId,
  targetReleaseDate,
}: {
  workspaceId: string;
  projectId: string;
  projectName: string;
  timezone: string;
  signalId?: string | null;
  targetReleaseDate: string;
}) {
  const pathname = usePathname();
  const base = `/w/${workspaceId}/projects/${projectId}`;

  const tabs = [
    { href: base, label: "Overview", exact: true },
    { href: `${base}/work`, label: "Tasks" },
    { href: `${base}/timeline`, label: "Timeline" },
    { href: `${base}/plan`, label: "Plan with AI" },
    { href: `${base}/discussion`, label: "Discussion" },
    { href: `${base}/decisions`, label: "Decisions" },
    { href: `${base}/activity`, label: "Activity" },
  ];

  return (
    <div className="mb-6 border-b border-rule">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
        <div>
          <span className="font-mono text-[11px] uppercase tracking-[0.045em] text-muted">
            Project · {humanTimezone(timezone)}
          </span>
          <h1 className="text-[28px] font-normal tracking-[-0.035em] text-ink">{projectName}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <QuickActions root={base} />
          <StatusPill tone="neutral" label={`Due ${targetReleaseDate}`} />
          {signalId && (
            <Link
              href={`${base}/impact/${signalId}`}
              className="inline-flex min-h-[34px] items-center border border-impact bg-impact-tint px-3 font-mono text-[11px] uppercase tracking-[0.04em] text-impact-side hover:underline"
            >
              Review changes →
            </Link>
          )}
        </div>
      </div>

      <nav aria-label="Project sections" className="flex flex-wrap gap-1 pb-px">
        {tabs.map((t, i) => {
          const Icon = [
            LayoutDashboard,
            ListChecks,
            CalendarDays,
            Sparkles,
            MessageSquare,
            CheckCheck,
            History,
          ][i]!;
          const active = t.exact
            ? pathname === t.href
            : pathname === t.href || pathname.startsWith(`${t.href}/`);
          return (
            <Link
              key={t.href}
              aria-current={active ? "page" : undefined}
              href={t.href}
              className={`min-h-[40px] whitespace-nowrap border-b-2 px-3 py-2 text-[14px] transition-colors ${
                active
                  ? "border-ink font-medium text-ink"
                  : "border-transparent text-muted hover:text-ink"
              }`}
            >
              <Icon size={16} />
              {t.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
