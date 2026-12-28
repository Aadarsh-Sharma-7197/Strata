"use client";
import { QuickActions } from "./lens";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { StatusPill } from "@strata/ui";

export function ProjectTabs({
  workspaceId,
  projectId,
  projectName,
  targetReleaseDate,
}: {
  workspaceId: string;
  projectId: string;
  projectName: string;
  targetReleaseDate: string;
}) {
  const pathname = usePathname();
  const base = `/w/${workspaceId}/projects/${projectId}`;

  const tabs = [
    { href: base, label: "Overview", exact: true },
    { href: `${base}/work`, label: "Work" },
    { href: `${base}/timeline`, label: "Timeline" },
    { href: `${base}/plan`, label: "Brief Planner" },
    { href: `${base}/discussion`, label: "Discussion" },
    { href: `${base}/decisions`, label: "Decisions" },
    { href: `${base}/activity`, label: "Activity" },
  ];

  return (
    <div className="mb-6 border-b border-rule">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
        <div>
          <span className="font-mono text-[11px] uppercase tracking-[0.045em] text-muted">
            Project · America/New_York
          </span>
          <h1 className="text-[28px] font-normal tracking-[-0.035em] text-ink">{projectName}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <QuickActions root={base} />
          <StatusPill tone="neutral" label={`Target ${targetReleaseDate}`} />
          <Link
            href={`${base}/impact/sig-gc-api-delay`}
            className="inline-flex min-h-[34px] items-center border border-risk/40 bg-risk-tint px-3 font-mono text-[11px] uppercase tracking-[0.04em] text-risk hover:bg-[#FFD8CA]"
          >
            Impact Review →
          </Link>
        </div>
      </div>

      <nav aria-label="Project sections" className="flex gap-1 overflow-x-auto pb-px">
        {tabs.map((t) => {
          const active = t.exact
            ? pathname === t.href
            : pathname === t.href || pathname.startsWith(`${t.href}/`);
          return (
            <Link
              key={t.href}
              href={t.href}
              className={`min-h-[40px] whitespace-nowrap border-b-2 px-3 py-2 text-[14px] transition-colors ${
                active
                  ? "border-ink font-medium text-ink"
                  : "border-transparent text-muted hover:text-ink"
              }`}
            >
              {t.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
