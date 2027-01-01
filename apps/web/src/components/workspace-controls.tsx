"use client";
import { useState, useEffect } from "react";
import type { Data } from "@/lib/team";
export function Controls({ url, owner, data }: { url: string; owner: boolean; data: Data }) {
  const [stats, set] = useState<{
      used: number;
      limit: number;
      failures: number;
      atLimit: boolean;
    }>(),
    [error, fail] = useState(""),
    [waiting, busy] = useState(false);
  useEffect(() => {
    let active = true;
    fetch(url.replace(/board$/, "reports"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "usage" }),
    })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((r) => {
        if (active) set(r);
      })
      .catch(() => {
        if (active) fail("Usage unavailable. Reopen Settings to retry.");
      });
    return () => {
      active = false;
    };
  }, [url]);
  return (
    <section>
      <h2>Usage & account</h2>
      {stats ? (
        <>
          <p>
            Personal AI requests today · {stats.used} of {stats.limit}. Resets daily.{" "}
            {stats.atLimit ? "Today's shared AI allowance has been reached." : ""}
          </p>
          {owner && (
            <p>
              Actions that couldn&apos;t finish in the past 24 hours · {stats.failures}. Check
              Approvals for details.
            </p>
          )}
        </>
      ) : (
        !error && <p role="status">Checking usage…</p>
      )}
      {owner && (
        <button
          onClick={() => {
            const href = URL.createObjectURL(
              new Blob([JSON.stringify({ format: "strata-board-v1", data })], {
                type: "application/json",
              }),
            );
            const a = document.createElement("a");
            a.href = href;
            a.download = "strata-workspace.json";
            a.click();
            setTimeout(() => URL.revokeObjectURL(href), 10000);
          }}
        >
          Export workspace board
        </button>
      )}
      <details>
        <summary>Delete my account</summary>
        <p>
          Sign in again first. This permanently removes your profile, sign-in access and
          memberships. Shared records and audit history remain. Sole-owner workspaces are archived
          and become inaccessible. Export them first. Shared workspace owners cannot delete their
          account here.
        </p>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const values = Object.fromEntries(new FormData(e.currentTarget));
            if (!confirm("Permanently delete your account?")) return;
            busy(true);
            try {
              const res = await fetch("/api/auth/delete-account", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(values),
              });
              if (res.ok) location.replace("/signin");
              else fail((await res.json()).message);
            } catch {
              fail("Check your connection and sign-in status before retrying.");
            } finally {
              busy(false);
            }
          }}
        >
          <label>
            Account email
            <input type="email" name="email" required />
          </label>
          <label>
            Type DELETE MY ACCOUNT
            <input name="confirm" required pattern="DELETE MY ACCOUNT" />
          </label>
          <button disabled={waiting}>Permanently delete account</button>
        </form>
      </details>
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
