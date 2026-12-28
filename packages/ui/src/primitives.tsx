"use client";

import React from "react";
import { AlertTriangle, CheckCircle2, Clock, Lock } from "lucide-react";

export function StatusPill({
  tone = "neutral",
  label,
  className = "",
}: {
  tone?: "neutral" | "brief" | "evidence" | "work" | "impact" | "decision" | "risk" | "ink";
  label: string;
  className?: string;
}) {
  const styles: Record<string, string> = {
    neutral: "bg-[#EEF2EE] text-ink border-rule",
    brief: "bg-brief text-ink border-ink/15",
    evidence: "bg-evidence-tint text-ink border-evidence-side/40",
    work: "bg-work-tint text-ink border-work-side/40",
    impact: "bg-impact text-white border-impact-side",
    decision: "bg-decision text-white border-decision-side",
    risk: "bg-risk-tint text-risk border-risk/30",
    ink: "bg-ink text-white border-ink",
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 border px-2 py-0.5 font-mono text-[11px] uppercase tracking-[0.045em] ${styles[tone]} ${className}`}
    >
      {tone === "risk" && <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />}
      {label}
    </span>
  );
}

export function RiskBanner({
  headline,
  supporting,
  action,
}: {
  headline: string;
  supporting: string;
  action?: React.ReactNode;
}) {
  return (
    <div
      role="status"
      className="flex flex-col gap-3 border border-risk/30 bg-risk-tint p-4 text-risk sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
        <div>
          <p className="font-sans text-[15px] font-medium text-risk">{headline}</p>
          <p className="mt-0.5 text-[14px] text-ink/80">{supporting}</p>
        </div>
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

export function PrimaryButton({
  children,
  className = "",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type={props.type ?? "button"}
      className={`inline-flex min-h-[44px] items-center justify-center gap-2 border border-ink bg-ink px-4 py-2 font-sans text-[14px] font-medium text-white transition-[background-color,transform] duration-100 ease-out hover:bg-[#1C2623] active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function SecondaryButton({
  children,
  className = "",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type={props.type ?? "button"}
      className={`inline-flex min-h-[44px] items-center justify-center gap-2 border border-outline bg-paper px-4 py-2 font-sans text-[14px] font-medium text-ink transition-[background-color,transform] duration-100 ease-out hover:bg-[#EEF3EC] active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-start gap-3 border border-rule bg-paper p-6">
      <Clock className="h-5 w-5 text-muted" aria-hidden="true" />
      <h3 className="text-[17px] font-medium text-ink">{title}</h3>
      <p className="max-w-[60ch] text-[14px] leading-relaxed text-muted">{description}</p>
      {action ? <div className="pt-1">{action}</div> : null}
    </div>
  );
}

export function PermissionDeniedState({
  message = "You do not have permission to view or modify this resource.",
}: {
  message?: string;
}) {
  return (
    <div role="alert" className="flex items-start gap-3 border border-rule bg-[#F4F6F4] p-6">
      <Lock className="mt-0.5 h-5 w-5 shrink-0 text-muted" aria-hidden="true" />
      <div>
        <h3 className="text-[16px] font-medium text-ink">Access restricted</h3>
        <p className="mt-1 text-[14px] text-muted">{message}</p>
      </div>
    </div>
  );
}

export function SuccessNotice({ title, detail }: { title: string; detail?: string }) {
  return (
    <div role="status" className="flex items-start gap-3 border border-work-side/40 bg-work-tint p-4 text-ink">
      <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-work-side" aria-hidden="true" />
      <div>
        <p className="text-[14px] font-medium">{title}</p>
        {detail ? <p className="mt-0.5 text-[13px] text-muted">{detail}</p> : null}
      </div>
    </div>
  );
}

export function AvatarCircle({
  initials,
  color = "#09100E",
  size = 28,
  title,
}: {
  initials: string;
  color?: string;
  size?: number;
  title?: string;
}) {
  return (
    <span
      title={title}
      aria-label={title ?? initials}
      style={{ width: size, height: size, backgroundColor: color }}
      className="inline-flex shrink-0 items-center justify-center rounded-full font-mono text-[11px] font-medium uppercase text-white"
    >
      {initials}
    </span>
  );
}
