import { TranscriptPreview } from "@/components/transcript-preview";
import Link from "next/link";
import { getStore } from "@strata/db";
import { getCurrentUserId } from "@/lib/auth";
import { StatusPill } from "@strata/ui";
import { humanDate } from "@/lib/ux-copy";

export const metadata = {
  title: "Meetings",
};

export default async function MeetingsPage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  const userId = await getCurrentUserId();
  const store = getStore();
  const ctx = store.getAuthContext(workspaceId, userId);
  const meetings = store.listMeetings(ctx);

  return (
    <div className="max-w-[1040px] space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <span className="font-mono text-[11px] uppercase tracking-[0.045em] text-muted">
            Notes, decisions & follow-ups
          </span>
          <h1 className="mt-1 text-[32px] font-normal tracking-[-0.04em] text-ink">
            Meetings
          </h1>
        </div>
        <StatusPill tone="evidence" label="Notes & transcripts" />
      </div>

      <div className="divide-y divide-rule border border-rule bg-paper">
        {meetings.map((m) => (
          <Link
            key={m.id}
            href={`/w/${workspaceId}/meetings/${m.id}`}
            className="flex flex-col justify-between gap-2 p-5 hover:bg-[#F3F7F2] sm:flex-row sm:items-center"
          >
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-[12px] text-muted">{humanDate(m.date)}</span>
                <StatusPill tone="work" label={`${m.extractedDecisions.length} decision${m.extractedDecisions.length === 1 ? "" : "s"}`} />
                <StatusPill tone="impact" label={`${m.actionCandidates.length} follow-up${m.actionCandidates.length === 1 ? "" : "s"}`} />
              </div>
              <h2 className="mt-2 text-[19px] font-medium text-ink">{m.title}</h2>
              <p className="mt-1 text-[13px] text-muted">{m.consentNote}</p>
            </div>
            <span className="font-mono text-[12px] text-ink">Open notes →</span>
          </Link>
        ))}
      </div>
      <TranscriptPreview />
    </div>
  );
}
