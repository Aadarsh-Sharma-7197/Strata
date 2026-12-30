"use client";
import { PendingRows } from "./workspace-loading";
import { useEffect, useState, useMemo, useRef } from "react";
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
  members,
}: {
  d: Data;
  url: string;
  q: string;
  source: (id: string) => void;
  owner: boolean;
  members: { id: string; name: string }[];
}) {
  const [looking, setLooking] = useState(false);
  const [extra, set] = useState<RecordText[]>([]),
    [vectors, enable] = useState(false),
    [message, show] = useState(""),
    [busy, wait] = useState(false);
  const [project, pick] = useState(""),
    [kind, filter] = useState(""),
    [ownerId, assign] = useState("");
  const allowed = useMemo(() => {
    const ids = new Set<string>();
    for (const [type, items] of [
      ["Project", d.projects],
      ["Task", d.tasks],
      ["Message", d.messages],
      ["Note", d.notes],
      ["Risk", d.risks],
    ] as const)
      for (const item of items)
        if (
          (!project || ("project" in item ? item.project : item.id) === project) &&
          (!kind || ("type" in item ? item.type : type) === kind) &&
          (!ownerId || ("owner" in item && item.owner === ownerId))
        )
          ids.add(item.id);
    return ids;
  }, [d, project, kind, ownerId]);
  const list = useMemo(() => records(d).filter((t) => allowed.has(t.id)), [d, allowed]),
    byId = useMemo(() => new Map(list.map((x) => [x.id, x])), [list]),
    ranked = useMemo(() => rank(list, q), [list, q]),
    request = useRef(0);
  const results = [
    ...new Map(
      [...extra.map((e) => byId.get(e.id)).filter((r): r is RecordText => !!r), ...ranked].map(
        (r) => [r.id, r],
      ),
    ).values(),
  ];
  async function find(op: string, signal?: AbortSignal) {
    const current = ++request.current;
    setLooking(op === "lookup");
    try {
      const r = await fetch(url.replace(/board$/, "search"), {
        method: "POST",
        signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ op, q, consent: op === "vector" || op === "index" }),
      });
      const data = await r.json();
      if (signal?.aborted || current !== request.current) return;
      if (!r.ok)
        throw Error(data.message || "Advanced search unavailable. Local results still work.");
      if (op === "lookup") enable(data.vectors);
      if (data.results) set(data.results);
      show(
        data.message ||
          (op === "semantic"
            ? "Semantic matches from " +
              data.indexed +
              " indexed records, followed by text matches."
            : "") ||
          (op === "vector" ? "Vector matches first, followed by local results." : ""),
      );
    } catch (e) {
      if (!signal?.aborted && current === request.current) show((e as Error).message);
    } finally {
      if (current === request.current) setLooking(false);
    }
  }
  useEffect(() => {
    const controller = new AbortController();
    const start = request.current;
    setLooking(true);
    set([]);
    show("");
    const timer = setTimeout(() => {
      if (request.current === start) void find("lookup", controller.signal);
    }, 250);
    return () => {
      request.current++;
      controller.abort();
      clearTimeout(timer);
    };
  }, [url, q]);
  return (
    <>
      <button
        disabled={busy || !q.trim()}
        onClick={async () => {
          wait(true);
          await find("semantic");
          wait(false);
        }}
      >
        Search by meaning
      </button>
      <details>
        <summary>Search options</summary>
        <label>
          Project filter
          <select value={project} onChange={(e) => pick(e.target.value)}>
            <option value="">All projects</option>
            {d.projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>
        </label>
        <label>
          Record type
          <select value={kind} onChange={(e) => filter(e.target.value)}>
            <option value="">All types</option>
            {["Task", "Project", "Meetings", "Documents", "Message", "Risk"].map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        <label>
          Task owner
          <select value={ownerId} onChange={(e) => assign(e.target.value)}>
            <option value="">Any owner</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </label>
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
            Rebuild search index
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
      <p role="status" className={busy || looking ? "working-label" : undefined}>{busy ? "Working…" : looking && !results.length ? "Searching…" : message}</p>
      {results.length ? (
        results.map((r) => (
          <button key={r.id} className="line" onClick={() => source(r.id)}>
            {r.title} · {r.body.slice(0, 100)}
          </button>
        ))
      ) : (
        busy || looking ? <PendingRows /> : <p>No matching records. Try a shorter phrase.</p>
      )}
    </>
  );
}
