"use client";
import { useState } from "react";
import { parseMeetingTranscript, type ParsedTranscript } from "@strata/ai";

const sample = `[09:00] Maya: We agreed to ship guest checkout without account creation.
[09:10] Mina: I will own the rollback instructions.
[09:15] Pri: Regression must include mobile Safari.
[09:30] Jon: Can we test against a mock endpoint?`;

export function TranscriptPreview() {
  const [source, edit] = useState(sample);
  const [preview, show] = useState<ParsedTranscript | null>(null);
  const [line, select] = useState("");
  const current = preview?.segments.find((seg) => seg.id === line);
  return (
    <section className="transcript-preview" data-reveal>
      <span className="strata-label-pill">Transcript lab · Local only</span>
      <h2>From talk to tasks</h2>
      <p>
        Use sample text only. This browser preview flags possible decisions, actions and questions
        with simple matching rules. Review the original wording before assigning work.
      </p>
      <div className="transcript-grid">
        <div>
          <label htmlFor="notes">One speaker per line</label>
          <textarea
            id="notes"
            maxLength={12000}
            rows={9}
            value={source}
            onChange={(e) => {
              edit(e.target.value);
              show(null);
              select("");
            }}
          />
          <button
            className="bg-ink text-white px-4 py-3 disabled:opacity-50"
            disabled={!source.trim()}
            onClick={() => {
              show(parseMeetingTranscript(source));
              select("");
            }}
          >
            Preview notes ↗
          </button>
          <button
            className="underline px-3 py-3"
            onClick={() => {
              edit(sample);
              show(null);
              select("");
            }}
          >
            Reset sample
          </button>
        </div>
        <div className="transcript-out" aria-live="polite">
          {preview ? (
            <div className="result-in">
              <strong>
                {preview.segments.length} segments · {preview.decisions.length} possible decisions ·{" "}
                {preview.actions.length} actions
              </strong>
              {preview.decisions.map((d) => (
                <button key={d.id} onClick={() => select(d.segmentId)}>
                  Decision? / {d.text} ↗
                </button>
              ))}
              {preview.actions.map((a) => (
                <button key={a.id} onClick={() => select(a.evidenceSegmentId)}>
                  Action? / {a.text} ↗
                </button>
              ))}
              {preview.openQuestions.map((q, i) => (
                <p key={i}>Question / {q}</p>
              ))}
              {current && (
                <blockquote key={current.id} className="result-in">
                  {current.timestamp} {current.speaker} — {current.text}
                </blockquote>
              )}
              {!preview.actions.length && !preview.decisions.length && (
                <p>No action or decision phrases matched. Review the transcript manually.</p>
              )}
            </div>
          ) : (
            <>
              <strong>Source review</strong>
              <div className="wave" aria-hidden="true">
                {Array.from({ length: 34 }, (_, i) => (
                  <i
                    key={i}
                    style={{
                      height: (14 + Math.abs(Math.sin(i * 0.48) * Math.cos(i * 0.79)) * 82).toFixed(4) + "%",
                      animationDelay: i * 0.03 + "s",
                    }}
                  />
                ))}
              </div>
              <p>
                Preview the notes, then select a candidate to see who said it and when. No tasks
                will be created.
              </p>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
