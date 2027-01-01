"use client";
import { Quiet } from "@/components/workspace-kit";
export default function Failed({ reset }: { reset: () => void }) {
  return (
    <Quiet scene="offline">
      <h1>Couldn’t load this view</h1>
      <p>Check your connection and try again.</p>
      <button className="clarity-link" onClick={reset}>
        Retry
      </button>
    </Quiet>
  );
}
