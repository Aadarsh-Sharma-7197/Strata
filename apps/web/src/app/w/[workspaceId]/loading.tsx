"use client";
import { usePathname } from "next/navigation";
import { PendingRows } from "@/components/workspace-loading";
export default function Loading() {
  const path = usePathname();
  const grid = /\/(projects|work|meetings|docs)$/.test(path);
  const wide = /\/(health|today|impact|approvals|timeline)(\/|$)/.test(path);
  return (
    <div role="status" aria-busy="true" className="stage-loader" data-wide={wide} data-grid={grid}>
      <span className="sr-only">Loading workspace records</span>
      <i />
      <PendingRows count={grid ? 6 : wide ? 4 : 8} />
    </div>
  );
}
