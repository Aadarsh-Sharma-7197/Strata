import { Lens } from "@/components/lens";
import Link from "next/link";
import { getStore } from "@strata/db";
import { getCurrentUserId } from "@/lib/auth";
import { StatusPill } from "@strata/ui";
import { humanDate, humanDocKind } from "@/lib/ux-copy";

export const metadata = {
  title: "Documents",
};

export default async function DocsPage({ params }: { params: Promise<{ workspaceId: string }> }) {
  const { workspaceId } = await params;
  const userId = await getCurrentUserId();
  const store = getStore();
  const ctx = store.getAuthContext(workspaceId, userId);
  const docs = store.listDocs(ctx);
  const featured = docs[0];
  const rest = docs.slice(1);

  return (
    <div className="max-w-[1160px] space-y-6">
      <div>
        <span className="font-mono text-[11px] uppercase tracking-[0.045em] text-muted">
          Team knowledge · Saved history
        </span>
        <h1 className="mt-1 text-[32px] font-normal tracking-[-0.04em] text-ink">
          Documents
        </h1>
      </div>

      {featured ? (
        <Link
          href={`/w/${workspaceId}/docs/${featured.id}`}
          className="block border border-ink bg-ink p-6 text-paper hover:bg-[#16201C]"
        >
          <div className="flex items-center gap-2">
            <StatusPill tone="brief" label={humanDocKind(featured.kind)} />
            <span className="font-mono text-[11px] text-[#9FB0A7]">Version {featured.version}</span>
          </div>
          <h2 className="mt-3 text-[26px] font-normal tracking-[-0.03em]">{featured.title}</h2>
          <p className="mt-2 max-w-[68ch] line-clamp-2 text-[14px] text-[#CBD6D0]">
            {featured.content.replace(/#+/g, "").trim()}
          </p>
        </Link>
      ) : null}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {rest.map((d) => (
          <Link
            key={d.id}
            href={`/w/${workspaceId}/docs/${d.id}`}
            className="flex flex-col justify-between border border-rule bg-paper p-5 hover:border-ink"
          >
            <div>
              <StatusPill tone={d.kind === "runbook" ? "work" : "evidence"} label={humanDocKind(d.kind)} />
              <h3 className="mt-3 text-[18px] font-medium text-ink">{d.title}</h3>
              <p className="mt-1.5 line-clamp-3 text-[13px] text-muted">
                {d.content.replace(/#+/g, "").trim()}
              </p>
            </div>
            <div className="mt-4 font-mono text-[11px] text-muted">
              Version {d.version} · Updated {humanDate(d.updatedAt)}
            </div>
          </Link>
        ))}
      </div>
      <Lens
        title="Reading list"
        description="Select a document to preview its opening lines. Longer bars indicate more words."
        unit="Word count"
        accent="#ceb2ff"
        rows={docs.map((d) => ({
          name: d.title,
          value: d.content.trim().split(/\s+/).filter(Boolean).length,
          detail: d.content.replace(/#+/g, "").trim().slice(0, 170),
          link: "/w/" + workspaceId + "/docs/" + d.id,
        }))}
      />
    </div>
  );
}
