"use client";
import { useRef, useState, useEffect } from "react";
interface Engine {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start(): void;
  stop(): void;
  abort(): void;
  onerror: () => void;
  onend: () => void;
  onresult: (e: {
    resultIndex: number;
    results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>;
  }) => void;
}
export function Dictate({ append }: { append: (s: string) => void }) {
  const ref = useRef<Engine | null>(null),
    [live, record] = useState(false),
    [message, show] = useState("");
  useEffect(
    () => () => {
      const v = ref.current;
      ref.current = null;
      v?.abort();
    },
    [],
  );
  function toggle() {
    if (ref.current) {
      ref.current.stop();
      return;
    }
    const native = window as Window & {
      SpeechRecognition?: new () => Engine;
      webkitSpeechRecognition?: new () => Engine;
    };
    const Speech = native.SpeechRecognition || native.webkitSpeechRecognition;
    if (!Speech) {
      show("Dictation isn’t supported here. Paste or type your notes instead.");
      return;
    }
    try {
      const v = new Speech();
      ref.current = v;
      v.lang = navigator.language;
      v.continuous = true;
      v.interimResults = false;
      v.onresult = (e) => {
        if (ref.current === v)
          for (let i = e.resultIndex; i < e.results.length; i++) {
            const r = e.results[i];
            if (r?.isFinal) append(r[0].transcript.trim());
          }
      };
      v.onend = () => {
        if (ref.current === v) {
          ref.current = null;
          record(false);
        }
      };
      v.onerror = () => {
        if (ref.current === v)
          show("Speech recognition stopped. Check microphone access or paste a transcript.");
      };
      show("");
      v.start();
      record(true);
    } catch {
      record(false);
      ref.current = null;
      show("Could not start dictation. Type or paste the transcript.");
    }
  }
  return (
    <details
      onToggle={(e) => {
        if (!e.currentTarget.open) ref.current?.stop();
      }}
    >
      <summary>Dictate meeting notes</summary>
      <p>
        Get everyone’s permission first. Your browser may send audio to its speech provider. Review
        the resulting text before saving.
      </p>
      <button type="button" aria-pressed={live} onClick={toggle}>
        {live ? "Stop dictation" : "Start dictation"}
      </button>
      <p role="status">{message || (live ? "Listening…" : "")}</p>
    </details>
  );
}
