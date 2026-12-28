"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AuthSplitLayout } from "@/components/auth-split-layout";
import { SuccessNotice } from "@strata/ui";

function VerifyRunner() {
  const params = useSearchParams();
  const token = params.get("token") ?? "";
  const [status, setStatus] = useState<"verifying" | "ok" | "error">("verifying");
  const [message, setMessage] = useState("");

  const started=React.useRef("");
  useEffect(() => {
    if(token&&started.current===token)return;started.current=token;
    if (!token) {
      setStatus("error");
      setMessage("Missing verification token.");
      return;
    }
    fetch("/api/auth/verify-email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    })
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d?.error?.message ?? "Verification failed.");
        setStatus("ok");
        setMessage(d.message ?? "Email verified.");
      })
      .catch((e) => {
        setStatus("error");
        setMessage(e instanceof Error ? e.message : "Verification failed.");
      });
  }, [token]);

  return (
    <div className="space-y-4">
      {status === "verifying" ? <p className="text-[14px] text-muted">Verifying your email…</p> : null}
      {status === "ok" ? <SuccessNotice title={message} /> : null}
      {status === "error" ? (
        <div role="alert" className="border border-risk/30 bg-risk-tint p-3 text-[13px] text-risk">
          {message}
        </div>
      ) : null}
      <Link href={status==="ok"?"/app":"/confirm"} className="inline-block font-medium text-ink underline">
        {status==="ok"?"Continue to workspace →":"Request another link →"}
      </Link>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <AuthSplitLayout
      activeLayer="work"
      stepLabel="Verification"
      heading="Verify your email."
      subheading="Confirming your account address."
    >
      <Suspense fallback={<p className="text-[14px] text-muted">Loading…</p>}>
        <VerifyRunner />
      </Suspense>
    </AuthSplitLayout>
  );
}
