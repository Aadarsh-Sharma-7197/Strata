import Link from "next/link";
import { notFound } from "next/navigation";
import { getStore } from "@strata/db";
import { getCurrentUserId } from "@/lib/auth";
import { StatusPill } from "@strata/ui";
import { humanActionStatus, humanConfidence, humanDate, humanMeetingSource } from "@/lib/ux-copy";
import { AskAssistantButton } from "@/components/assistant-provider";

export default async function MeetingDetailPage({
  params,
}: {
  params: Promise<{ workspaceId: string; meetingId: string }>;
}) {
  const { workspaceId, meetingId } = await params;
  const userId = await getCurrentUserId();
  const store = getStore();
  const ctx = store.getAuthContext(workspaceId, userId);
  const meeting = store.listMeetings(ctx).find((m) => m.id === meetingId);
  if (!meeting) notFound();

  const users = store.listUsersInWorkspace(ctx);

  return (
    <div className="max-w-[1200px] space-y-6">
      <Link
        href={`/w/${workspaceId}/meetings`}
        className="inline-block font-mono text-[12px] uppercase text-muted hover:text-ink"
      >
        ← Back to meetings
      </Link>

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <span className="font-mono text-[11px] uppercase text-muted">
            {humanDate(meeting.date)} · {humanMeetingSource(meeting.sourceKind)}
          </span>
          <h1 className="mt-1 text-[30px] font-normal tracking-[-0.035em] text-ink">
            {meeting.title}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <AskAssistantButton prompt="Summarize this meeting" label="Summarize" />
          <AskAssistantButton prompt="Create tasks from this meeting" label="Draft tasks" />
          <StatusPill tone="work" label={meeting.consentConfirmed ? "Consent recorded" : "Pending consent"} />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.4fr_1fr]">
        {/* Transcript segments */}
        <section className="border border-rule bg-paper">
          <div className="border-b border-rule px-5 py-3 font-mono text-[11px] uppercase text-muted">
            Transcript ({meeting.segments.length} lines)
          </div>
          <div className="divide-y divide-rule">
            {meeting.segments.map((seg) => (
              <div key={seg.id} id={seg.id} className="px-5 py-3.5">
                <div className="flex items-center gap-2 font-mono text-[11px] text-muted">
                  <span className="font-medium text-ink">{seg.speaker}</span>
                  <span>{seg.timestamp ?? "No timestamp"}</span>
                </div>
                <p className="mt-1 text-[14px] leading-relaxed text-ink">{seg.text}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Extracted Decisions & Action Candidates */}
        <div className="space-y-5">
          <section className="border border-rule bg-paper p-5">
            <h2 className="font-mono text-[11px] uppercase text-muted">Key decisions</h2>
            <ul className="mt-3 space-y-2.5">
              {meeting.extractedDecisions.map((d) => (
                <li key={d.id} className="border-l-[3px] border-decision bg-decision-tint p-3 text-[13px] text-ink">
                  <div>{d.text}</div>
                  <a href={`#${d.segmentId}`} className="mt-1 inline-block font-mono text-[10px] uppercase text-decision underline">
                    Jump to quote
                  </a>
                </li>
              ))}
            </ul>
          </section>

          <section className="border border-rule bg-paper p-5">
            <h2 className="font-mono text-[11px] uppercase text-muted">Suggested follow-ups</h2>
            <ul className="mt-3 space-y-2.5">
              {meeting.actionCandidates.map((a) => (
                <li key={a.id} className="border border-rule p-3 text-[13px]">
                  <div className="flex items-center justify-between gap-2">
                    <StatusPill tone={a.status === "reused" ? "work" : "evidence"} label={humanActionStatus(a.status)} />
                    <span className="font-mono text-[10px] uppercase text-muted">{humanConfidence(a.confidence)}</span>
                  </div>
                  <p className="mt-1.5 font-medium text-ink">{a.text}</p>
                  <p className="mt-1 text-[12px] text-muted">
                    Owner: {users.find((u) => u.id === a.proposedOwnerId)?.name ?? "Unassigned"} · Due: {a.proposedDueDate ? humanDate(a.proposedDueDate) : "Not set"}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
