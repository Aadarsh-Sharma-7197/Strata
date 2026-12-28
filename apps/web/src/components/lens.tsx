"use client";
import React, { useState } from "react";
import Link from "next/link";
import { HoldToConfirm, OriginMenu } from "@strata/ui";
import { useRouter } from "next/navigation";

export interface Slice {
  name: string;
  detail: string;
  value: number;
  link: string;
}
export function Lens({
  title,
  description,
  unit,
  rows,
  accent,
}: {
  title: string;
  description: string;
  unit: string;
  rows: Slice[];
  accent: string;
}) {
  const [selected, pick] = useState(0);
  const [expanded, toggle] = useState(false);
  const current = rows[selected] ?? rows[0];
  if (!current) return null;
  const max = Math.max(1, ...rows.map((row) => row.value));
  return (
    <section className="lens" data-reveal style={{ "--accent": accent } as React.CSSProperties}>
      <div>
        <span className="strata-label-pill">{unit}</span>
        <h2>{title}</h2>
        <p>{description}</p>
        <div key={current.link + selected} className="lens-preview" aria-live="polite">
          <strong>{current.name}</strong>
          <p>{current.detail}</p>
          <Link href={current.link}>Open record ↗</Link>
        </div>
      </div>
      <div className="lens-plot">
        <span>{unit} / Select to inspect</span>
        {rows.slice(0, expanded ? rows.length : 6).map((row, i) => (
          <button key={row.link + i} onClick={() => pick(i)} aria-pressed={row === current}>
            <span>{row.name}</span>
            <b>{row.value}</b>
            <i>
              <em
                style={{ width: (100 * row.value) / max + "%", animationDelay: i * 0.04 + "s" }}
              />
            </i>
          </button>
        ))}
        {rows.length > 6 && (
          <button
            onClick={() => {
              toggle(!expanded);
              pick(0);
            }}
          >
            {expanded ? "Collapse ↑" : "Show all " + rows.length + " ↓"}
          </button>
        )}
      </div>
    </section>
  );
}

export function QuickActions({ root }: { root: string }) {
  const router = useRouter();
  return (
    <OriginMenu
      triggerLabel="Quick links ↗"
      items={["Work", "Timeline", "Discussion", "Decisions", "Activity"].map((label) => ({
        label,
        onSelect: () => router.push(root + "/" + label.toLowerCase()),
      }))}
    />
  );
}

export function PracticeArchive() {
  const [archived, set] = useState(false);
  return (
    <section className="archive-sample" data-reveal>
      <div>
        <span className="strata-label-pill">Practice / local preview</span>
        <h2>Archive a sample project</h2>
        <p>
          Try the confirmation gesture on a temporary copy. This rehearsal never changes shared
          projects.
        </p>
      </div>
      <div aria-live="polite">
        {archived ? (
          <>
            <p>Launch rehearsal archived for this preview.</p>
            <button className="underline p-3" onClick={() => set(false)}>
              Undo archive
            </button>
          </>
        ) : (
          <>
            <strong>Launch rehearsal</strong>
            <HoldToConfirm
              label="Archive sample"
              onConfirm={() => set(true)}
              alternativeLabel="Archive with one click"
            />
          </>
        )}
      </div>
    </section>
  );
}
