"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  Check,
  Copy,
  ExternalLink,
  FileText,
  FolderGit2,
  Globe,
  HardDrive,
  ListChecks,
} from "lucide-react";
import { describeExternalUrl, humanTaskStatus } from "@/lib/ux-copy";

export function ResourceLinkCard({
  kind,
  title,
  subtitle,
  href,
  status,
  meta,
  actionLabel,
  onClick,
}: {
  kind: "task" | "document" | "meeting";
  title: string;
  subtitle?: string;
  href?: string;
  status?: string;
  meta?: string;
  actionLabel?: string;
  onClick?: () => void;
}) {
  const [copied, setCopied] = useState(false);

  const Icon =
    kind === "task" ? ListChecks : kind === "meeting" ? CalendarDays : FileText;
  const openText =
    actionLabel ??
    (kind === "task" ? "Open task" : kind === "meeting" ? "Open meeting" : "Open document");

  const copyLink = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!href) return;
    const full = href.startsWith("http")
      ? href
      : `${window.location.origin}${href.startsWith("/") ? href : `/${href}`}`;
    try {
      await navigator.clipboard.writeText(full);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const inner = (
    <div className="group flex items-center justify-between gap-3 border border-rule bg-paper px-4 py-3 transition-colors hover:border-ink">
      <div className="flex min-w-0 items-start gap-3">
        <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center border border-rule bg-[#F5F8F4] text-ink">
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="truncate text-[14px] font-medium text-ink">{title}</span>
            {status ? (
              <span className="border border-rule bg-[#F5F8F4] px-1.5 py-0.5 text-[11px] text-muted">
                {humanTaskStatus(status)}
              </span>
            ) : null}
          </div>
          {(subtitle || meta) && (
            <p className="mt-0.5 truncate text-[12px] text-muted">
              {[subtitle, meta].filter(Boolean).join(" · ")}
            </p>
          )}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        {href ? (
          <button
            type="button"
            onClick={copyLink}
            aria-label={copied ? "Link copied" : `Copy link to ${title}`}
            title={copied ? "Copied" : "Copy link"}
            className="inline-flex h-8 w-8 items-center justify-center border border-transparent text-muted hover:border-rule hover:text-ink"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-work-side" /> : <Copy className="h-3.5 w-3.5" />}
          </button>
        ) : null}
        <span className="inline-flex items-center gap-1 text-[12px] font-medium text-ink">
          <span className="hidden sm:inline">{openText}</span>
          <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
        </span>
      </div>
    </div>
  );

  if (href) {
    return (
      <Link href={href} className="block">
        {inner}
      </Link>
    );
  }
  return (
    <button type="button" onClick={onClick} className="block w-full text-left">
      {inner}
    </button>
  );
}

export function ExternalLinkChip({
  url,
  title,
}: {
  url: string;
  title?: string;
}) {
  const [copied, setCopied] = useState(false);
  const info = describeExternalUrl(url, title);
  if (!info.safeUrl) return <span>{info.label}</span>;

  const Icon =
    info.platform === "github"
      ? FolderGit2
      : info.platform === "drive"
        ? HardDrive
        : info.platform === "calendar"
          ? CalendarDays
          : info.platform === "docs"
            ? FileText
            : Globe;

  return (
    <span className="inline-flex max-w-full items-center gap-1 border border-rule bg-paper px-2.5 py-1 text-[13px] text-ink">
      <a
        href={info.safeUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex min-w-0 items-center gap-1.5 hover:underline"
      >
        <Icon className="h-3.5 w-3.5 shrink-0 text-muted" aria-hidden="true" />
        <span className="truncate font-medium">{info.label}</span>
        {info.domain ? <span className="hidden text-[11px] text-muted sm:inline">· {info.domain}</span> : null}
        <ExternalLink className="h-3 w-3 shrink-0 text-muted" aria-label="Opens in new tab" />
      </a>
      <button
        type="button"
        aria-label={copied ? "Link copied" : `Copy link for ${info.label}`}
        title={copied ? "Copied" : "Copy link"}
        onClick={() => {
          void navigator.clipboard
            .writeText(info.safeUrl!)
            .then(() => {
              setCopied(true);
              window.setTimeout(() => setCopied(false), 1800);
            })
            .catch(() => setCopied(false));
        }}
        className="ml-1 inline-flex h-6 w-6 shrink-0 items-center justify-center text-muted hover:text-ink"
      >
        {copied ? <Check className="h-3 w-3 text-work-side" /> : <Copy className="h-3 w-3" />}
      </button>
    </span>
  );
}
