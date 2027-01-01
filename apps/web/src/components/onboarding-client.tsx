"use client";

import { District } from "./workspace-kit";
import React, { useState } from "react";
import { useRouter } from "next/navigation";
import type { PublicAuthUser, UserWorkspaceSummary } from "@strata/db";
import { AuthSplitLayout, type AuthStackLayer } from "@/components/auth-split-layout";
import { PrimaryButton, SecondaryButton, SuccessNotice } from "@strata/ui";

const ROLES = [
  "Founder",
  "Product manager",
  "Designer",
  "Engineer",
  "Team lead",
  "Student",
  "Other",
];

const TIMEZONE_OPTIONS = [
  { value: "America/New_York", label: "Eastern Time (US & Canada)" },
  { value: "America/Chicago", label: "Central Time (US & Canada)" },
  { value: "America/Denver", label: "Mountain Time (US & Canada)" },
  { value: "America/Los_Angeles", label: "Pacific Time (US & Canada)" },
  { value: "Europe/London", label: "London Time" },
  { value: "Europe/Berlin", label: "Central European Time" },
  { value: "Asia/Kolkata", label: "India Standard Time" },
  { value: "Asia/Singapore", label: "Singapore Time" },
  { value: "Asia/Tokyo", label: "Japan Time" },
  { value: "UTC", label: "Coordinated Universal Time (UTC)" },
];

const STEP_LAYERS: Record<number, AuthStackLayer> = {
  1: "decision", // Workspace foundation
  2: "impact", // Projects plate
  3: "work", // Collaboration plate
  4: "evidence", // Knowledge plate
  5: "brief", // Intelligence assembled
};

export function OnboardingClient({
  user,
  existingWorkspaces,
}: {
  user: PublicAuthUser;
  existingWorkspaces: UserWorkspaceSummary[];
}) {
  const router = useRouter();
  const initialStep = Math.min(5, Math.max(1, user.onboardingStep || 1));
  const [step, setStep] = useState(initialStep);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Step 1: Profile
  const [name, setName] = useState(user.name);
  const [role, setRole] = useState(user.professionalRole ?? "");
  const [timezone, setTimezone] = useState(user.timezone || "America/New_York");

  // Step 2: Workspace
  const [workspace, setWorkspace] = useState<UserWorkspaceSummary | null>(
    existingWorkspaces.find((w) => w.id === user.preferredWorkspaceId) ??
      existingWorkspaces[0] ??
      null,
  );
  const [wsName, setWsName] = useState(`${user.name.split(" ")[0] ?? "My"}'s Workspace`);
  const [wsSlug, setWsSlug] = useState("");

  // Step 3: Invites
  const [inviteEmail, setInviteEmail] = useState("");
  const [invites, setInvites] = useState<{ email: string; url: string; status: string }[]>([]);

  // Step 4: Project
  const [projName, setProjName] = useState("");
  const [projDesc, setProjDesc] = useState("");
  const [createdProjName, setCreatedProjName] = useState<string | null>(null);

  const advance = async (next: number, tour = false) => {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/onboarding/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ onboardingStep: next }),
      });
      if (!response.ok) throw new Error();
      if (next === 6 && workspace) router.push("/app/w/" + workspace.id + (tour ? "#welcome" : ""));
      else setStep(next);
    } catch {
      setError("Could not save your progress. Try again.");
    } finally {
      setBusy(false);
    }
  };
  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/onboarding/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, professionalRole: role || null, timezone, onboardingStep: 2 }),
      });
      if (!res.ok)
        throw new Error("Check your display name and time zone. Try Asia/Kolkata or UTC.");
      setStep(2);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save profile.");
    } finally {
      setBusy(false);
    }
  };

  const createWorkspace = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/onboarding/workspace", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: wsName, slug: wsSlug || undefined, timezone }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message ?? "Could not create workspace.");
      setWorkspace(data.workspace as UserWorkspaceSummary);
      setStep(3);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create workspace.");
    } finally {
      setBusy(false);
    }
  };

  const createInvite = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!workspace || !inviteEmail.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const sendEmail = new FormData(e.currentTarget).has("sendEmail");
      const res = await fetch("/api/onboarding/invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workspaceId: workspace.id, email: inviteEmail.trim(), sendEmail }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message ?? "Could not create invite.");
      setInvites((prev) => [
        ...prev,
        {
          email: inviteEmail.trim(),
          url: data.inviteUrl,
          status: data.emailed
            ? "Invitation sent"
            : sendEmail
              ? "Email not confirmed. Share the link privately."
              : "Private link ready",
        },
      ]);
      setInviteEmail("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create invitation.");
    } finally {
      setBusy(false);
    }
  };

  const createProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!workspace || !projName.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/onboarding/project", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceId: workspace.id,
          name: projName.trim(),
          description: projDesc,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message ?? "Could not create project.");
      setCreatedProjName(data.project.name);
      setStep(5);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create project.");
    } finally {
      setBusy(false);
    }
  };

  const titles: Record<number, { heading: string; sub: string }> = {
    1: { heading: "Let's make Strata yours.", sub: "Confirm your profile details." },
    2: {
      heading: "Where will your team work?",
      sub: "Name the space where your team will share projects. Already invited? Open your invitation link instead.",
    },
    3: {
      heading: "Bring your team together.",
      sub: "Create a private link or email an invitation. You can also do this later.",
    },
    4: {
      heading: "What are you working on?",
      sub: "Create your first project or start with a blank workspace.",
    },
    5: {
      heading: "Your workspace is ready.",
      sub: `${workspace?.name ?? "Your workspace"} is saved and ready.`,
    },
  };

  return (
    <AuthSplitLayout
      activeLayer={STEP_LAYERS[step] ?? "brief"}
      stepLabel={`0${step} / 05`}
      heading={titles[step]!.heading}
      subheading={titles[step]!.sub}
    >
      {error ? (
        <div
          role="alert"
          className="mb-4 border border-risk/30 bg-risk-tint p-3 text-[13px] text-risk"
        >
          {error}
        </div>
      ) : null}

      {step === 1 ? (
        <form onSubmit={saveProfile} className="space-y-4">
          <label className="block">
            <span className="font-mono text-[11px] uppercase text-muted">Display name</span>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1.5 min-h-[44px] w-full border border-outline bg-paper px-3 text-[15px] text-ink"
            />
          </label>
          <label className="block">
            <span className="font-mono text-[11px] uppercase text-muted">Role (optional)</span>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="mt-1.5 min-h-[44px] w-full border border-outline bg-paper px-3 text-[14px] text-ink"
            >
              <option value="">Select role…</option>
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="font-mono text-[11px] uppercase text-muted">Your time zone</span>
            <select
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              className="mt-1.5 min-h-[44px] w-full border border-outline bg-paper px-3 text-[14px] text-ink"
            >
              {!TIMEZONE_OPTIONS.some((t) => t.value === timezone) && (
                <option value={timezone}>{timezone.replace(/_/g, " ")}</option>
              )}
              {TIMEZONE_OPTIONS.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </label>
          <PrimaryButton type="submit" disabled={busy} className="w-full">
            {busy ? "Saving…" : "Continue →"}
          </PrimaryButton>
        </form>
      ) : null}

      {step === 2 ? (
        <form onSubmit={createWorkspace} className="space-y-4">
          <label className="block">
            <span className="font-mono text-[11px] uppercase text-muted">Workspace name</span>
            <input
              required
              value={wsName}
              onChange={(e) => setWsName(e.target.value)}
              className="mt-1.5 min-h-[44px] w-full border border-outline bg-paper px-3 text-[15px] text-ink"
            />
          </label>
          <details className="text-[13px]">
            <summary className="cursor-pointer text-muted hover:text-ink">
              More options
            </summary>
            <label className="mt-3 block">
              <span className="font-mono text-[11px] uppercase text-muted">
                Custom team handle (optional)
              </span>
              <input
                value={wsSlug}
                onChange={(e) => setWsSlug(e.target.value)}
                placeholder="my-team"
                className="mt-1.5 min-h-[44px] w-full border border-outline bg-paper px-3 font-mono text-[13px] text-ink"
              />
            </label>
          </details>
          <div className="flex gap-2">
            <SecondaryButton type="button" onClick={() => setStep(1)}>
              ← Back
            </SecondaryButton>
            <PrimaryButton type="submit" disabled={busy} className="flex-1">
              {busy ? "Creating…" : "Create workspace →"}
            </PrimaryButton>
          </div>
        </form>
      ) : null}

      {step === 3 ? (
        <div className="space-y-4">
          <form onSubmit={createInvite} className="flex flex-wrap gap-2">
            <label className="order-last w-full text-sm">
              <input type="checkbox" name="sendEmail" /> Email invitation
            </label>
            <input
              type="email"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="teammate@company.com"
              className="min-h-[44px] min-w-0 flex-1 border border-outline bg-paper px-3 text-[14px] text-ink"
            />
            <PrimaryButton type="submit" disabled={busy || !inviteEmail.trim()}>
              Get link
            </PrimaryButton>
          </form>

          {invites.length > 0 ? (
            <div className="space-y-2 border border-rule bg-paper p-3">
              {invites.map((inv) => (
                <div key={inv.url} className="flex flex-col gap-1 text-[12px]">
                  <span className="font-medium text-ink">{inv.email}</span>
                  <span role="status">{inv.status}</span>
                  <input
                    aria-label="Invitation link"
                    readOnly
                    onFocus={(e) => e.currentTarget.select()}
                    value={inv.url}
                  />
                </div>
              ))}
            </div>
          ) : null}

          <div className="flex gap-2 pt-2">
            <SecondaryButton type="button" onClick={() => advance(2)}>
              Start another
            </SecondaryButton>
            <PrimaryButton type="button" onClick={() => advance(4)} className="flex-1">
              {invites.length > 0 ? "Continue →" : "Skip for now →"}
            </PrimaryButton>
          </div>
        </div>
      ) : null}

      {step === 4 ? (
        <form onSubmit={createProject} className="space-y-4">
          <label className="block">
            <span className="font-mono text-[11px] uppercase text-muted">Project name</span>
            <input
              value={projName}
              onChange={(e) => setProjName(e.target.value)}
              placeholder="Q1 Launch"
              className="mt-1.5 min-h-[44px] w-full border border-outline bg-paper px-3 text-[15px] text-ink"
            />
          </label>
          <label className="block">
            <span className="font-mono text-[11px] uppercase text-muted">
              Description (optional)
            </span>
            <textarea
              rows={3}
              value={projDesc}
              onChange={(e) => setProjDesc(e.target.value)}
              className="mt-1.5 w-full border border-outline bg-paper p-3 text-[14px] text-ink"
            />
          </label>
          <div className="flex flex-wrap gap-2">
            <SecondaryButton type="button" onClick={() => advance(5)}>
              Skip
            </SecondaryButton>
            <PrimaryButton type="submit" disabled={busy || !projName.trim()} className="flex-1">
              {busy ? "Creating…" : "Create project →"}
            </PrimaryButton>
          </div>
        </form>
      ) : null}

      {step === 5 ? (
        <div className="space-y-4">
          <div className="setup-art"><District scene="launch" seed={workspace?.name??"launch"}/></div><SuccessNotice
            title={`${workspace?.name ?? "Workspace"} created`}
            detail={
              createdProjName
                ? `First project: ${createdProjName}`
                : "Ready for your first project."
            }
          />
          <div className="border border-rule bg-[#eff5eb] p-5">
            <p className="font-mono text-xs uppercase tracking-wider">Your first minute</p>
            <h2 className="my-2 text-xl">Find your way around</h2>
            <p className="mb-4 text-sm">See where to create work, find a decision and review a change before it affects your team.</p>
            <PrimaryButton disabled={busy} onClick={() => void advance(6,true)}>Start guided tour →</PrimaryButton>
          </div>
          <PrimaryButton disabled={busy}
            onClick={() => {
              if (workspace) {
                void advance(6);
              }
            }}
            className="w-full"
          >
            Enter workspace →
          </PrimaryButton>
        </div>
      ) : null}
    </AuthSplitLayout>
  );
}
