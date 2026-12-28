import Link from "next/link";
import { getAiMode } from "@strata/contracts";
import { quotaLedger } from "@strata/ai";
import { getCurrentUserId } from "@/lib/auth";
import { StatusPill } from "@strata/ui";

export const metadata = {
  title: "Usage & Quotas",
};

export default async function UsageSettingsPage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  const userId = (await getCurrentUserId()) ?? "anonymous";
  const quota = quotaLedger.getSnapshot(userId);
  const aiMode = getAiMode();

  return (
    <div className="max-w-[960px] space-y-6">
      <Link href={`/w/${workspaceId}/settings`} className="inline-block font-mono text-[12px] uppercase text-muted hover:text-ink">
        ← Back to settings
      </Link>
      <div>
        <span className="font-mono text-[11px] uppercase text-muted">₹0 Budget · Hard Quota Guards</span>
        <h1 className="mt-1 text-[30px] font-normal tracking-[-0.035em] text-ink">Usage & privacy controls</h1>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="border border-rule bg-paper p-5">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] uppercase text-muted">AI Mode</span>
            <StatusPill tone="brief" label={aiMode} />
          </div>
          <p className="mt-3 text-[14px] text-muted">
            Public demos stay in <code className="font-mono text-[12px] text-ink">fixture</code> mode with zero paid fallback models.
          </p>
        </div>

        <div className="border border-rule bg-paper p-5">
          <span className="font-mono text-[11px] uppercase text-muted">Daily generation cap (global)</span>
          <div className="mt-2 text-[32px] font-normal tabular-nums text-ink">
            {quota.dailyGlobalUsed} / {quota.dailyGlobalLimit}
          </div>
          <div className="mt-1 text-[12px] text-muted">Per-user: {quota.dailyUserUsed} / {quota.dailyUserLimit}</div>
        </div>

        <div className="border border-rule bg-paper p-5">
          <span className="font-mono text-[11px] uppercase text-muted">Atlas Free M0 storage</span>
          <div className="mt-2 text-[32px] font-normal tabular-nums text-ink">0.18 / 512 MB</div>
          <div className="mt-1 text-[12px] text-muted">Bulk imports automatically pause at 70% capacity.</div>
        </div>

        <div className="border border-rule bg-paper p-5">
          <span className="font-mono text-[11px] uppercase text-muted">Provider billing quota</span>
          <div className="mt-2 text-[22px] font-normal text-ink">Unknown (no live key)</div>
          <div className="mt-1 text-[12px] text-muted">No automatic upgrades or paid failover enabled.</div>
        </div>
      </div>
    </div>
  );
}
