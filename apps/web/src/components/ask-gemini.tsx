"use client";
import { PendingRows } from "./workspace-loading";
import { useState } from "react";
type Result = { text: string; links: { id: string; quote: string }[] };
export function AskGemini({
  url,
  question,
  source,
}: {
  url: string;
  question: string;
  source: (id: string) => void;
}) {
  const [busy, setBusy] = useState(false),
    [result, set] = useState<Result>();
  const [prior, remember] = useState("");
  async function send() {
    setBusy(true);
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "question",
          question:
            prior && prior !== question && question.length < 425
              ? ("Follow-up: " + question + " | Prior question: " + prior).slice(0, 500)
              : question,
          consent: true,
        }),
      });
      if (!res.ok) throw Error();
      set(await res.json());
      remember(question);
    } catch {
      set({
        text: "Couldn’t reach Gemini. Try the workspace shortcuts or ask again later.",
        links: [],
      });
    } finally {
      setBusy(false);
    }
  }
  return (
    <section>
      <p>
        Send your question, the previous question if it fits, and up to six matching workspace
        excerpts to Gemini. Google may use free-tier inputs to improve its products. Only send
        information your team permits.
      </p>
      <button disabled={busy || question.trim().length < 3 || question.length > 500} aria-busy={busy} onClick={send}>
        {busy ? "Checking sources…" : "Share excerpts and ask Gemini"}
      </button>
      {prior && (
        <p>
          Previous question · {prior}{" "}
          <button
            type="button"
            onClick={() => {
              remember("");
              set(undefined);
            }}
          >
            Clear context
          </button>
        </p>
      )}
      {busy && !result && <PendingRows count={2} />}
      {result && (
        <div aria-live="polite">
          <p>{result.text}</p>
          {result.links.length > 0 && <h3>Sources</h3>}
          {result.links.map((x, i) => (
            <button className="line" key={i} onClick={() => source(x.id)}>
              “{x.quote}” ↗
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
