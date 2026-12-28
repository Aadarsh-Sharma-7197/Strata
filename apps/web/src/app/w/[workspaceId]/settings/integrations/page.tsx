import Link from "next/link";
import { getStore } from "@strata/db";
import { getCurrentUserId } from "@/lib/auth";
import { StatusPill } from "@strata/ui";

export const metadata = {
  title: "Integrations",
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
        <span className="font-mono text-[11px] uppercase text-muted">Connected work · Sample fixtures</span>
        <h1 className="mt-1 text-[30px] font-normal tracking-[-0.035em] text-ink">Integrations directory</h1>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {integrations.map((int) => (
          <div key={int.id} className={`flex flex-col justify-between border p-5 ${TINTS[int.provider] ?? "border-rule bg-paper"}`}>
            <div>
              <div className="flex items-center justify-between gap-2">
                <StatusPill
                  tone={int.status === "connected_sample" ? "ink" : "neutral"}
                  label={int.status === "connected_sample" ? "Imported sample" : int.status}
                />
                <span className="font-mono text-[11px] tabular-nums text-muted">{int.importedCount} items</span>
              </div>
              <h2 className="mt-4 text-[19px] font-medium text-ink">{int.name}</h2>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {int.scopes.map((s) => (
                  <span key={s} className="border border-ink/15 bg-paper px-1.5 py-0.5 font-mono text-[10px] text-ink">
                    {s}
                  </span>
                ))}
              </div>
            </div>
            <div className="mt-5 border-t border-ink/15 pt-3 font-mono text-[11px] text-muted">
              Last sync: {int.lastSyncAt ? int.lastSyncAt.slice(0, 10) : "Never"}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
