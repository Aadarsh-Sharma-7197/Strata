"use client";
import React, { useId, useState } from "react";
import { ChartColumn, FolderOpen, Check, ChevronDown, ArrowRight } from "lucide-react";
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
  const [selected, pick] = useState<Slice>();
  const [expanded, toggle] = useState(false);
  const id = useId();
  const visible = expanded ? rows : rows.slice(0, 6);
  const current =
    visible.find((row) => row.link === selected?.link && row.name === selected.name) ?? visible[0];
  if (!current)
    return (
      <section className="lens-empty">
        <h2>{title}</h2>
        <p>No records to preview.</p>
      </section>
    );
  const max = Math.max(1, ...rows.map((row) => row.value));
  const destination = current.link.split(/[?#]/)[0] ?? "";
  const label = /\/work\/[^/]+$/.test(destination)
    ? "Open task"
    : /\/timeline$/.test(destination)
      ? "View timeline"
      : /\/docs\/[^/]+$/.test(destination)
        ? "Open document"
        : /\/meetings\/[^/]+$/.test(destination)
          ? "Open meeting"
          : "Open record";
  return (
    <section className="lens" style={{ "--accent": accent } as React.CSSProperties}>
      <div>
        <span className="strata-label-pill">
          <ChartColumn size={16} /> {unit}
        </span>
        <h2>{title}</h2>
        <p>{description}</p>
        <div id={id} tabIndex={-1} className="lens-preview" aria-live="polite">
          <strong>
            <Check size={16} aria-hidden /> {current.name}
          </strong>
          <p>{current.detail}</p>
          <Link href={current.link}>
            <FolderOpen size={16} />
            {label} <ArrowRight size={15} aria-hidden />
          </Link>
        </div>
      </div>
      <div className="lens-plot">
        <span>Select a row to preview</span>
        {visible.map((row, i) => (
          <React.Fragment key={JSON.stringify([row.link, row.name, i])}>
            <button
              aria-controls={id}
              aria-pressed={current === row}
              aria-label={row.name + ", " + row.value + " " + unit}
              onClick={() => pick(row)}
            >
              <span>{row.name}</span>
              <b>
                {current === row && <Check size={17} aria-hidden />}
                {row.value}
              </b>
              <i aria-hidden>
                <em style={{ width: Math.max(0, (100 * row.value) / max) + "%" }} />
              </i>
            </button>
            {row === current && (
              <button className="lens-jump" onClick={() => document.getElementById(id)?.focus()}>
                Go to preview ↑
              </button>
            )}
          </React.Fragment>
        ))}
        {rows.length > 6 && (
          <button
            aria-expanded={expanded}
            onClick={() => {
              if (expanded && !rows.slice(0, 6).includes(current)) pick(rows[0]);
              toggle(!expanded);
            }}
          >
            {expanded ? "Show first 6 of " + rows.length : "Show all " + rows.length}
            <ChevronDown size={17} />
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
      triggerLabel="Quick links"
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
