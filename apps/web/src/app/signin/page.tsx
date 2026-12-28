"use client";

import React, { useState } from "react";
import Link from "next/link";

import { Eye, EyeOff } from "lucide-react";
import { AuthSplitLayout } from "@/components/auth-split-layout";
import { SocialLogin } from "@/components/social-login";
import { ProgressActionButton } from "@strata/ui";

export default function SignInPage() {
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
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error?.message ?? "Invalid email or password.");
        return;
      }
      const next = new URLSearchParams(location.search).get("next");
      window.location.replace(
        next && /^\/invite\/[\w-]+$/.test(next) ? next : data.nextUrl || "/app",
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
      artwork="signin"
      stepLabel="Sign in"
      heading="Welcome back."
      subheading="Continue to your Strata workspace."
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
            Email address
          </span>
          <input
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@company.com"
            className="mt-1.5 min-h-[44px] w-full border border-outline bg-paper px-3 text-[15px] text-ink"
          />
        </label>

        <label className="block">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] uppercase tracking-[0.045em] text-muted">
              Password
            </span>
            <Link
              href="/forgot-password"
              className="font-mono text-[11px] text-muted underline underline-offset-4 hover:text-ink"
            >
              Forgot password?
            </Link>
          </div>
          <div className="relative mt-1.5">
            <input
              type={showPw ? "text" : "password"}
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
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
        </label>

        <ProgressActionButton
          idleLabel="Sign in"
          loading={busy}
          stageLabel="Signing in…"
          type="submit"
          className="w-full"
        />
      </form>

      <SocialLogin />
      <div className="mt-6 space-y-2 text-[14px] text-muted">
        <p>
          New to Strata?{" "}
          <Link href="/signup" className="font-medium text-ink underline underline-offset-4">
            Create an account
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
