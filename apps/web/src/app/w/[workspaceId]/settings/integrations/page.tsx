import Link from "next/link";
import { getStore } from "@strata/db";
import { getCurrentUserId } from "@/lib/auth";
import { StatusPill } from "@strata/ui";
import { humanDate, humanIntegrationStatus, humanScope } from "@/lib/ux-copy";

export const metadata = {
  title: "Connected Apps",
};

const TINTS: Record<string, string> = {
  github: "bg-brief-tint border-brief-side/30",
  google_calendar: "bg-evidence-tint border-evidence-side/30",
  email_import: "bg-work-tint border-work-side/30",
};

export default async function IntegrationsPage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  const userId = await getCurrentUserId();
  const store = getStore();
  const ctx = store.getAuthContext(workspaceId, userId);
  const integrations = store.listIntegrations(ctx);

  return (
    <div className="max-w-[1100px] space-y-6">
      <Link href={`/w/${workspaceId}/settings`} className="inline-block font-mono text-[12px] uppercase text-muted hover:text-ink">
        ← Back to settings
      </Link>
      <div>
        <span className="font-mono text-[11px] uppercase text-muted">External tools · Sample connections</span>
        <h1 className="mt-1 text-[30px] font-normal tracking-[-0.035em] text-ink">Connected apps</h1>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {integrations.map((int) => (
          <div key={int.id} className={`flex flex-col justify-between border p-5 ${TINTS[int.provider] ?? "border-rule bg-paper"}`}>
            <div>
              <div className="flex items-center justify-between gap-2">
                <StatusPill
                  tone={int.status === "connected_sample" || int.status === "connected_live" ? "ink" : "neutral"}
                  label={humanIntegrationStatus(int.status)}
                />
                <span className="font-mono text-[11px] tabular-nums text-muted">{int.importedCount} item{int.importedCount === 1 ? "" : "s"}</span>
              </div>
              <h2 className="mt-4 text-[19px] font-medium text-ink">{int.name}</h2>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {int.scopes.map((s) => (
                  <span key={s} className="border border-ink/15 bg-paper px-1.5 py-0.5 text-[11px] text-ink">
                    {humanScope(s)}
                  </span>
                ))}
              </div>
            </div>
            <div className="mt-5 border-t border-ink/15 pt-3 text-[12px] text-muted">
              Last updated: {int.lastSyncAt ? humanDate(int.lastSyncAt) : "Not synced yet"}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
