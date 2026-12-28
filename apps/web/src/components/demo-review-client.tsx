"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { ReleaseReview, type ReleaseReviewScenario } from "@strata/ui";

export function DemoReviewClient({platform,
  scenarios,
  reviewHref,
  sourceHref,
}: {
 platform?:boolean; scenarios: ReleaseReviewScenario[];
  reviewHref: string;
  sourceHref: string;
}) {
  const router = useRouter();

  return (
    <ReleaseReview platform={platform}
      autoPlay
      scenarios={scenarios}
      defaultScenarioId="reported"
      initialLayer={platform?"brief":"impact"}
      sourceHref={sourceHref}
      reviewActionLabel="Open full impact review →"
      onReviewAction={() => router.push(reviewHref)}
      footerDisclosure="Sample project · Try another handoff date without changing the schedule."
    />
  );
}
