"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AuthSplitLayout } from "@/components/auth-split-layout";
import { PrimaryButton, SuccessNotice } from "@strata/ui";

function ResetForm() {
  const params = useSearchParams();
  const token = params.get("token") ?? "";
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error?.message ?? "Reset link invalid or expired.");
        return;
      }
      setDone(true);
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <div className="space-y-4">
        <SuccessNotice title="Password updated. All previous sessions were signed out." />
        <Link href="/signin" className="inline-block font-medium text-ink underline">
          Sign in with your new password →
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {error ? (
        <div role="alert" className="border border-risk/30 bg-risk-tint p-3 text-[13px] text-risk">
          {error}
        </div>
      ) : null}
      <label className="block">
        <span className="font-mono text-[11px] uppercase text-muted">New password</span>
        <input
          type="password"
          required
          minLength={8}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="mt-1.5 min-h-[44px] w-full border border-outline bg-paper px-3 text-[15px] text-ink"
        />
      </label>
      <PrimaryButton type="submit" disabled={busy || !token} className="w-full">
        {busy ? "Updating…" : "Update password"}
      </PrimaryButton>
    </form>
  );
}

export default function ResetPasswordPage() {
  return (
    <AuthSplitLayout
      activeLayer="decision"
      stepLabel="Security"
      heading="Choose a new password."
      subheading="Single-use token verification."
    >
      <Suspense fallback={<p className="text-[14px] text-muted">Loading…</p>}>
        <ResetForm />
      </Suspense>
    </AuthSplitLayout>
  );
}
