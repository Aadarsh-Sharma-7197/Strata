import { StrataWordmark } from "@strata/ui";

export function PendingRows({ count = 3 }: { count?: number }) {
  return (
    <div className="pending-rows" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <div key={i}><i /><span><i /><i /></span></div>
      ))}
    </div>
  );
}

export function WorkspaceLoading() {
  return (
    <div className="desk workspace-loading" data-signed-in="">
      <header><StrataWordmark size={22} /><span role="status">Loading workspace…</span></header>
      <aside aria-hidden="true"><PendingRows count={10} /></aside>
      <main id="main-content" aria-busy="true">
        <div className="loading-title" aria-hidden="true"><i /><i /></div>
        <div className="columns" aria-hidden="true">
          {[0,1,2,3].map(i => <section key={i}><i /><PendingRows /></section>)}
        </div>
      </main>
    </div>
  );
}
