"use client";

import React, { useState } from "react";
import Link from "next/link";

import { Eye, EyeOff } from "lucide-react";
import { AuthSplitLayout } from "@/components/auth-split-layout";
import { SocialLogin } from "@/components/social-login";
import { ProgressActionButton } from "@strata/ui";

export default function SignUpPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "America/New_York";
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password, timezone: tz }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error?.message ?? "Could not create account.");
        return;
      }
      const next = new URLSearchParams(location.search).get("next");
      window.location.replace(
        data.nextUrl?.startsWith("/confirm")
          ? data.nextUrl
          : next && /^\/invite\/[\w-]+$/.test(next)
            ? next
            : data.nextUrl || "/app",
      );
      return;
    } catch {
      setError("Unable to reach Strata. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthSplitLayout
      artwork="signup"
      stepLabel="Create account"
      heading="Create your account."
      subheading="Start building your team's workspace."
    >
      <form onSubmit={onSubmit} className="space-y-4">
        {error ? (
          <div
            role="alert"
            className="border border-risk/30 bg-risk-tint p-3 text-[13px] text-risk"
          >
            {error}
          </div>
        ) : null}

        <label className="block">
          <span className="font-mono text-[11px] uppercase tracking-[0.045em] text-muted">
            Full name
          </span>
          <input
            type="text"
            autoComplete="name"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Alex Rivera"
            className="mt-1.5 min-h-[44px] w-full border border-outline bg-paper px-3 text-[15px] text-ink"
          />
        </label>

        <label className="block">
          <span className="font-mono text-[11px] uppercase tracking-[0.045em] text-muted">
            Email address
          </span>
          <input
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="alex@company.com"
            className="mt-1.5 min-h-[44px] w-full border border-outline bg-paper px-3 text-[15px] text-ink"
          />
        </label>

        <label className="block">
          <span className="font-mono text-[11px] uppercase tracking-[0.045em] text-muted">
            Password
          </span>
          <div className="relative mt-1.5">
            <input
              type={showPw ? "text" : "password"}
              autoComplete="new-password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters"
              className="min-h-[44px] w-full border border-outline bg-paper px-3 pr-11 text-[15px] text-ink"
            />
            <button
              type="button"
              aria-label={showPw ? "Hide password" : "Show password"}
              onClick={() => setShowPw((v) => !v)}
              className="absolute right-0 top-0 inline-flex h-[44px] w-[44px] items-center justify-center text-muted hover:text-ink"
            >
              {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          <span className="mt-1 block text-[12px] text-muted">
            Minimum 8 characters. Passphrases supported.
          </span>
        </label>

        <ProgressActionButton
          idleLabel="Create account"
          loading={busy}
          stageLabel="Creating…"
          type="submit"
          className="w-full"
        />
      </form>

      <SocialLogin />
      <div className="mt-6 space-y-2 text-[14px] text-muted">
        <p>
          Already have an account?{" "}
          <Link href="/signin" className="font-medium text-ink underline underline-offset-4">
            Sign in
          </Link>
        </p>
        <p>
          <Link
            href="/demo"
            className="font-mono text-[11px] uppercase tracking-[0.04em] hover:text-ink"
          >
            Explore interactive demo workspace →
          </Link>
        </p>
      </div>
    </AuthSplitLayout>
  );
}
