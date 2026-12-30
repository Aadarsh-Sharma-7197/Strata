"use client";
import { useState, useEffect } from "react";
import { AuthSplitLayout } from "@/components/auth-split-layout";
export default function Confirm() {
  const [message, set] = useState(""),
    [busy, wait] = useState(false),
    [link, preview] = useState("");
  useEffect(() => {
    if (new URLSearchParams(location.search).get("delivery") === "failed") {
      set("Your account was created, but the verification email couldn’t be sent. Try resending it.");
    }
  }, []);
  async function resend() {
    wait(true);
    try {
      const r = await fetch("/api/auth/resend", { method: "POST" });
      const data = await r.json();
      preview(data.path || "");
      set(
        r.ok
          ? "Check your inbox and spam folder."
          : r.status === 429
            ? "Please wait 15 minutes before trying again."
            : "Couldn’t send the link. Check your sign-in or contact your administrator.",
      );
    } catch {
      set("Check your connection and try again.");
    } finally {
      wait(false);
    }
  }
  return (
    <AuthSplitLayout
      activeLayer="evidence"
      stepLabel="Account verification"
      heading="Check your email."
      subheading="Open the verification link to continue. If you were invited, reopen your invitation after confirming your address."
    >
      <button className="bg-ink text-white p-3" disabled={busy} onClick={resend}>
        {busy ? "Sending…" : "Resend verification link"}
      </button>
      <p role="status">{message}</p>
      {link && <a href={link}>Open local verification</a>}
      <a className="block underline mt-4" href="/signin">
        Use another account
      </a>
    </AuthSplitLayout>
  );
}
