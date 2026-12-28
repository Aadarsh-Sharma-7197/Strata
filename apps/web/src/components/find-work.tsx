"use client";
import { useEffect, useState } from "react";
import { rank, duplicates, records, type RecordText } from "@/lib/retrieval";
import type { Data, Task } from "@/lib/team";
export function Similar({ tasks, open }: { tasks: Task[]; open: (t: Task) => void }) {
  const pairs = duplicates(tasks);
  return (
    <>
      <p>
        Compare open tasks with overlapping concepts. Scores measure title similarity. Nothing is
        merged automatically.
      </p>
      {pairs.length ? (
        pairs.map(({ left, right, score, shared }) => (
          <section key={left.id + right.id}>
            <small>
              {Math.round(score * 100)}% overlap · {shared.join(", ")}
            </small>
            <div className="actions">
              {[left, right].map((t) => (
                <button key={t.id} onClick={() => open(t)}>
                  {t.key} · {t.title}
                </button>
              ))}
            </div>
          </section>
        ))
      ) : (
        <p>No likely duplicates in open tasks.</p>
      )}
    </>
  );
}
export function FindWork({
  d,
  url,
  q,
  source,
  owner,
}: {
  d: Data;
  url: string;
  q: string;
  source: (id: string) => void;
  owner: boolean;
}) {
  const [extra, set] = useState<RecordText[]>([]),
    [vectors, enable] = useState(false),
    [message, show] = useState(""),
    [busy, wait] = useState(false);
  const list = records(d),
    byId = new Map(list.map((x) => [x.id, x]));
  const results = [
    ...new Map(
      [
        ...extra.map((e) => byId.get(e.id)).filter((r): r is RecordText => !!r),
        ...rank(list, q),
      ].map((r) => [r.id, r]),
    ).values(),
  ];
  async function find(op: string, signal?: AbortSignal) {
    try {
      const r = await fetch(url.replace(/board$/, "search"), {
        method: "POST",
        signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ op, q, consent: op === "vector" || op === "index" }),
      });
      const data = await r.json();
      if (signal?.aborted) return;
      if (!r.ok)
        throw Error(data.message || "Advanced search unavailable. Local results still work.");
      if (op === "lookup") enable(data.vectors);
      if (data.results) set(data.results);
      show(
        data.message || (op === "vector" ? "Vector matches first, followed by local results." : ""),
      );
    } catch (e) {
      if (!signal?.aborted) show((e as Error).message);
    }
  }
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => find("lookup", controller.signal), 250);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [url, q]);
  return (
    <>
      <details>
        <summary>Search options</summary>
        <p>Local matching includes related words like “login” and “authentication”.</p>
        {owner && (
          <button
            disabled={busy}
            onClick={async () => {
              wait(true);
              await find("rebuild");
              wait(false);
            }}
          >
            Rebuild text index
          </button>
        )}
        {vectors && (
          <>
            <p>
              Optional vector search sends your query to Gemini. Indexing sends up to four workspace
              excerpts per click. Google may use free-tier inputs to improve products.
            </p>
            <button
              disabled={busy}
              onClick={async () => {
                wait(true);
                await find("vector");
                wait(false);
              }}
            >
              Send query to Gemini
            </button>
            {owner && (
              <button
                disabled={busy}
                onClick={async () => {
                  wait(true);
                  await find("index");
                  wait(false);
                }}
              >
                Send next batch for indexing
              </button>
            )}
          </>
        )}
      </details>
      <p role="status">{busy ? "Working…" : message}</p>
      {results.length ? (
        results.map((r) => (
          <button key={r.id} className="line" onClick={() => source(r.id)}>
            {r.title} · {r.body.slice(0, 100)}
          </button>
        ))
      ) : (
        <p>No matching records. Try a shorter phrase.</p>
      )}
    </>
  );
}
