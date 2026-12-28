"use client";

import React from "react";
import Link from "next/link";
import { PrimaryButton, SecondaryButton } from "@strata/ui";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main id="main-content" className="mx-auto flex min-h-[70vh] max-w-[680px] flex-col justify-center gap-4 px-6 py-16">
      <span className="strata-label-pill w-fit">Unexpected error</span>
      <h1 className="text-[36px] font-normal tracking-[-0.04em] text-ink">
        Something interrupted this view.
      </h1>
      <p className="text-[15px] leading-relaxed text-muted">
        {error.message || "The page encountered an error. Your committed workspace data is untouched."}
      </p>
      <div className="flex flex-wrap gap-3 pt-2">
        <PrimaryButton onClick={() => reset()}>Try again</PrimaryButton>
        <Link href="/">
          <SecondaryButton>Return home</SecondaryButton>
        </Link>
      </div>
    </main>
  );
}
