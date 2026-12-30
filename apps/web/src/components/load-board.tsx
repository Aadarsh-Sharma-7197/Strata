"use client";
import { WorkspaceLoading } from "./workspace-loading";
import { useEffect, useState } from "react";
import type { ComponentProps } from "react";
import type { Data } from "@/lib/team";
import type { Pointer } from "@/lib/revisions";
import { PersonalWorkspaceClient } from "./personal-workspace-client";
export async function download(url: string, pointer: Pointer) {
  const decoder = new TextDecoder(),
    text: string[] = [];
  for (let i = 0; i < pointer.count; i++) {
    const r = await fetch(
      url + "?revision=" + encodeURIComponent(pointer.revision) + "&part=" + i,
      { cache: "no-store" },
    );
    if (!r.ok) throw Error("Workspace changed while loading. Refresh and try again.");
    text.push(decoder.decode(await r.arrayBuffer(), { stream: true }));
  }
  const data = JSON.parse(text.join("") + decoder.decode()) as Data;
  if (data.version !== pointer.version) throw Error("Stale workspace. Refresh and try again.");
  return data;
}
export function LoadBoard({
  pointer,
  ...props
}: Omit<ComponentProps<typeof PersonalWorkspaceClient>, "initial"> & { pointer: Pointer }) {
  const [data, set] = useState<Data>(),
    [error, fail] = useState(false);
  useEffect(() => {
    let active = true;
    download("/api/workspaces/" + props.workspace.id + "/board", pointer)
      .then((d) => {
        if (active) set(d);
      })
      .catch(() => {
        if (active) fail(true);
      });
    return () => {
      active = false;
    };
  }, [pointer, props.workspace.id]);
  if (!data && !error) return <WorkspaceLoading />;
  return data ? (
    <PersonalWorkspaceClient {...props} initial={data} />
  ) : (
    <main id="main-content" className="desk p-12">
      <button onClick={() => location.reload()}>Unable to load this revision. Refresh</button>
    </main>
  );
}
