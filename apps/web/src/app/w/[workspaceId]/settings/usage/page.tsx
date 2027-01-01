import Link from "next/link";
import { getAiMode } from "@strata/contracts";
import { quotaLedger } from "@strata/ai";
import { getCurrentUserId } from "@/lib/auth";
import { StatusPill } from "@strata/ui";
import { humanAiMode } from "@/lib/ux-copy";

export const metadata = {
  title: "Usage & Privacy",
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
        <span className="font-mono text-[11px] uppercase text-muted">Free tier · Built-in spending guards</span>
        <h1 className="mt-1 text-[30px] font-normal tracking-[-0.035em] text-ink">Usage & privacy</h1>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="border border-rule bg-paper p-5">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] uppercase text-muted">AI assistance mode</span>
            <StatusPill tone="brief" label={humanAiMode(aiMode)} />
          </div>
          <p className="mt-3 text-[14px] text-muted">
            Public sample workspaces use safe example responses with no unexpected charges.
          </p>
        </div>

        <div className="border border-rule bg-paper p-5">
          <span className="font-mono text-[11px] uppercase text-muted">Daily AI requests (workspace)</span>
          <div className="mt-2 text-[32px] font-normal tabular-nums text-ink">
            {quota.dailyGlobalUsed} / {quota.dailyGlobalLimit}
          </div>
          <div className="mt-1 text-[12px] text-muted">Your requests today: {quota.dailyUserUsed} / {quota.dailyUserLimit}</div>
        </div>

        <div className="border border-rule bg-paper p-5">
          <span className="font-mono text-[11px] uppercase text-muted">Workspace storage</span>
          <div className="mt-2 text-[32px] font-normal tabular-nums text-ink">0.18 / 512 MB</div>
          <div className="mt-1 text-[12px] text-muted">Large imports pause automatically before reaching your limit.</div>
        </div>

        <div className="border border-rule bg-paper p-5">
          <span className="font-mono text-[11px] uppercase text-muted">Billing protection</span>
          <div className="mt-2 text-[22px] font-normal text-ink">Free plan active</div>
          <div className="mt-1 text-[12px] text-muted">Automatic upgrades and paid overages are disabled.</div>
        </div>
      </div>
    </div>
  );
}
