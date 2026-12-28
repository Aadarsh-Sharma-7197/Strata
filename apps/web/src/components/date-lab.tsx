"use client";
import { useState } from "react";
import Link from "next/link";
export function DateLab({
  options,
}: {
  options: { day: number; late: number; remaining: number; dates: string[] }[];
}) {
  const [index, pick] = useState(4),
    selection = options[index]!;
  return (
    <section className="date-lab" data-reveal>
      <div>
        <span className="strata-label-pill">Scenario lab · March 2027</span>
        <h2>Move the handoff.</h2>
        <p>
          Pick a working day for the API. Integration and regression each need two working days.
          Weekends are skipped.
        </p>
        <label htmlFor="handoff">API handoff · March {selection.day}</label>
        <input
          id="handoff"
          type="range"
          min={0}
          max={options.length - 1}
          value={index}
          aria-valuetext={"March " + selection.day}
          onChange={(e) => pick(Number(e.target.value))}
        />
        <div className="flex justify-between font-mono text-xs">
          <span>MAR 03</span>
          <span>MAR 12</span>
        </div>
        <p className="mt-6 text-sm">
          Independent simulation. The campaign target stays on March 12.
        </p>
      </div>
      <div className="lab-screen" aria-live="polite">
        <strong>Earliest finish / What if</strong>
        {selection.dates.map((date, i) => (
          <div key={i} className="lab-line">
            <span>{["API", "Integration", "Regression", "Release"][i]}</span>
            <span className="track">
              <i style={{ width: (index + i * 1.5 + 1) * 8 + "%" }} />
            </span>
            <b>{date}</b>
          </div>
        ))}
        <h3 key={index}>
          {selection.late
            ? selection.late + " working " + (selection.late === 1 ? "day" : "days") + " late"
            : selection.remaining
              ? selection.remaining +
                " buffer " +
                (selection.remaining === 1 ? "day" : "days") +
                " left"
              : "On time, no buffer"}
        </h3>
        <Link href="/w/ws-strata-demo/projects/proj-guest-checkout/timeline">
          Open the project timeline ↗
        </Link>
      </div>
    </section>
  );
}
