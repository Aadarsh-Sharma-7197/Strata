import Link from "next/link";
import { notFound } from "next/navigation";
import { getStore } from "@strata/db";
import { getCurrentUserId } from "@/lib/auth";
import { StatusPill } from "@strata/ui";

export default async function DocDetailPage({
  params,
}: {
  params: Promise<{ workspaceId: string; docId: string }>;
}) {
  const { workspaceId, docId } = await params;
  const userId = await getCurrentUserId();
  const store = getStore();
  const ctx = store.getAuthContext(workspaceId, userId);
  const doc = store.listDocs(ctx).find((d) => d.id === docId);
  if (!doc) notFound();

  return (
    <div className="max-w-[820px] space-y-5">
      <Link href={`/w/${workspaceId}/docs`} className="inline-block font-mono text-[12px] uppercase text-muted hover:text-ink">
        ← Back to docs
      </Link>
      <article className="border border-rule bg-paper p-6 sm:p-8">
        <div className="flex flex-wrap items-center gap-2">
          <StatusPill tone="evidence" label={doc.kind} />
          <span className="font-mono text-[11px] text-muted">v{doc.version} · {doc.updatedAt.slice(0, 10)}</span>
        </div>
        <h1 className="mt-3 text-[32px] font-normal tracking-[-0.035em] text-ink">{doc.title}</h1>
        <div className="mt-6 whitespace-pre-wrap border-t border-rule pt-6 text-[15px] leading-[1.7] text-ink/90">
          {doc.content}
        </div>
      </article>
    </div>
  );
}
