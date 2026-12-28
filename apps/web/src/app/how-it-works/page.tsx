import { ForecastLab } from "@/components/forecast-lab";
import Link from "next/link";
import { PublicHeader } from "@/components/public-header";
import { StatusPill } from "@strata/ui";

export const metadata = {
  title: "How It Works",
};

export default function HowItWorksPage() {
  const steps = [
    {
      num: "01",
      layer: "Brief",
      tone: "brief" as const,
      title: "Messy brief → structured plan",
      desc: "Create a project from a template or start with a blank board. When Gemini is connected you can also share a brief and review a draft.",
    },
    {
      num: "02",
      layer: "Source",
      tone: "evidence" as const,
      title: "Every claim links to a source",
      desc: "Open a task with a due date and post an update such as ‘The API is delayed by two working days.’ You can also specify the expected date.",
    },
    {
      num: "03",
      layer: "Work",
      tone: "work" as const,
      title: "Follow the work that depends on it",
      desc: "Strata checks which tasks must wait. It skips weekends when calculating the next working day.",
    },
    {
      num: "04",
      layer: "Impact",
      tone: "impact" as const,
      title: "See what will move",
      desc: "Compare the original and suggested dates. Try the example below without changing any of your work.",
    },
    {
      num: "05",
      layer: "Decision",
      tone: "decision" as const,
      title: "Decide as a team",
      desc: "A workspace owner or admin can adjust, reject or approve the suggestion. Approved dates and the decision are saved together.",
    },
  ];

  return (
    <div className="min-h-screen bg-paper">
      <PublicHeader />
      <main id="main-content" className="mx-auto w-full max-w-[1100px] px-[3%] py-14">
        <span className="strata-label-pill">Project guide</span>
        <h1 className="mt-4 text-[clamp(36px,4.5vw,64px)] font-normal leading-[1.03] tracking-[-0.05em] text-ink">
          How forecasts and approvals work.
        </h1>
        <p className="mt-4 max-w-[62ch] text-[17px] leading-relaxed text-muted">
          Follow a project from the first brief to a change of plans. Your team decides when dates
          change.
        </p>

        <div className="mt-12 divide-y divide-rule border-y border-rule">
          {steps.map((s) => (
            <div
              data-reveal
              key={s.num}
              className="method-row grid grid-cols-1 gap-4 py-8 sm:grid-cols-[160px_1fr]"
            >
              <div className="flex items-start gap-2">
                <span className="font-mono text-[13px] text-muted">{s.num}</span>
                <StatusPill tone={s.tone} label={s.layer} />
              </div>
              <div>
                <h2 className="text-[22px] font-medium tracking-[-0.02em] text-ink">{s.title}</h2>
                <p className="mt-2 max-w-[64ch] text-[15px] leading-relaxed text-muted">{s.desc}</p>
              </div>
            </div>
          ))}
        </div>

        <ForecastLab />
        <div className="mt-12 flex flex-wrap gap-3">
          <Link
            href="/demo"
            className="inline-flex min-h-[44px] items-center bg-ink px-5 text-[14px] font-medium text-white hover:bg-[#1C2623]"
          >
            Try the interactive demo →
          </Link>
          <Link
            href="/privacy"
            className="inline-flex min-h-[44px] items-center border border-outline px-5 text-[14px] font-medium text-ink hover:bg-[#EEF3EC]"
          >
            Privacy and data use
          </Link>
        </div>
      </main>
    </div>
  );
}
