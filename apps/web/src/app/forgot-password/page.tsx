"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AuthSplitLayout } from "@/components/auth-split-layout";
import { PrimaryButton, SuccessNotice } from "@strata/ui";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, fail] = useState("");
  const [sent, setSent] = useState<string | null>(null);
  const [devUrl, setDevUrl] = useState<string | null>(null);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    fail("");
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok)
        throw Error(
          data.error?.message || data.message || "Check your email address and try again.",
        );
      setSent(data.message ?? "Check your email for a reset link.");
      setDevUrl(data.devPreviewUrl ?? null);
    } catch (e) {
      fail((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthSplitLayout
      activeLayer="evidence"
      stepLabel="Account recovery"
      heading="Reset your password."
      subheading="Enter your email address to receive a single-use recovery link."
    >
      {error && <p role="alert">{error}</p>}
      {sent ? (
        <div className="space-y-4">
          <SuccessNotice title={sent} />
          {devUrl ? (
            <div className="border border-evidence-side/40 bg-evidence-tint p-3 text-[13px]">
              <div className="font-mono text-[10px] uppercase text-muted">
                local_dev email capture
              </div>
              <Link href={devUrl} className="mt-1 inline-block font-medium text-ink underline">
                Open password reset link →
              </Link>
            </div>
          ) : null}
          <Link href="/signin" className="inline-block text-[14px] font-medium text-ink underline">
            ← Back to sign in
          </Link>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4">
          <label className="block">
            <span className="font-mono text-[11px] uppercase text-muted">Email address</span>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1.5 min-h-[44px] w-full border border-outline bg-paper px-3 text-[15px] text-ink"
            />
          </label>
          <PrimaryButton type="submit" disabled={busy} className="w-full">
            {busy ? "Preparing link…" : "Send reset link"}
          </PrimaryButton>
          <Link href="/signin" className="block text-[13px] text-muted hover:text-ink">
            ← Back to sign in
          </Link>
        </form>
      )}
    </AuthSplitLayout>
  );
}
