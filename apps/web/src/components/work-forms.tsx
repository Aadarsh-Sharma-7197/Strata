"use client";
import { PendingRows } from "./workspace-loading";
import { dependencyMap } from "../lib/dependency-map";
import { terms, cosine } from "../lib/retrieval";
import { clips } from "../lib/audio-chunks";
import { Dictate } from "./dictate";
import { useState,useEffect,useRef } from "react";
import { parseMeetingTranscript } from "@strata/ai";
import type { Action, Data, Task, Member, Note } from "@/lib/team";
export type Save = (a: Action) => Promise<void>;
export function ProjectForm({
  save,
  ai,
  url,
  sample,
}: {
  save: Save;
  ai: boolean;
  url: string;
  sample: boolean;
}) {
  const launchPlan = () =>
    ["Finalize the brief", "Build the first version", "Test with users", "Launch"].map(
      (title, i) => ({ title, after: i ? [i - 1] : [], due: "" }),
    );
  const [title, name] = useState(sample ? "Website launch" : ""),
    [body, set] = useState(""),
    [plan, draft] = useState<{ title: string; due: string; after: number[] }[]>(
      sample ? launchPlan() : [],
    ),
    [status, show] = useState(""),
    [busy, wait] = useState(false);
  function template() {
    name(title || "Website launch");
    draft(launchPlan());
  }
  async function generate() {
    wait(true);
    show("");
    try {
      const r = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ kind: "draft", consent: true, brief: body }),
      });
      const result = await r.json();
      if (!r.ok) throw Error(result.error.message);
      draft(result.plan);
    } catch (e) {
      show((e as Error).message);
    } finally {
      wait(false);
    }
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save({ kind: "project", title, body, plan });
      }}
    >
      <h2>Create a project</h2>
      <p>Start with a name. You can add the first tasks now or later.</p>
      <label>
        Project name
        <input
          required
          maxLength={160}
          placeholder="e.g. Website launch"
          value={title}
          onChange={(e) => name(e.target.value)}
        />
      </label>
      <label>
        Brief
        <textarea
          value={body}
          onChange={(e) => set(e.target.value)}
          readOnly={busy}
          placeholder="What are you building and when is it due?"
        />
      </label>
      <div className="actions">
        <button type="button" disabled={busy} onClick={template}>
          Use launch template
        </button>
        {ai && (
          <button type="button" disabled={busy || body.trim().length < 5} aria-busy={busy} onClick={generate}>
            {busy ? "Drafting…" : "Draft tasks with AI"}
          </button>
        )}
      </div>
      <p>
        {ai
          ? "Write a short description (at least 5 characters) to draft tasks. Only this brief is shared with Google's AI service, which may use free-tier inputs to improve its products. Leave out sensitive details."
          : "AI planning isn't connected right now. Use the launch template or add tasks manually."}
      </p>
      {status && <p role="alert">{status}</p>}
      {busy && !plan.length && <PendingRows />}
      {!!plan.length && (
        <>
          <fieldset disabled={busy}>
          <strong>Review tasks before creating</strong>
          {plan.map((item, i) => (
            <div className="pair" key={i}>
              <label>
                {i + 1}. Task
                <input
                  required
                  value={item.title}
                  onChange={(e) =>
                    draft(plan.map((t, j) => (j === i ? { ...t, title: e.target.value } : t)))
                  }
                />
                {item.after.length
                  ? "After " + item.after.map((n) => n + 1).join(", ")
                  : "Starts independently"}
              </label>
              <label>
                Due
                <input
                  type="date"
                  value={item.due}
                  onChange={(e) =>
                    draft(plan.map((t, j) => (i === j ? { ...t, due: e.target.value } : t)))
                  }
                />
              </label>
            </div>
          ))}
          <button type="button" onClick={() => draft([])}>
            Clear plan
          </button>
          </fieldset>
        </>
      )}
      <button disabled={busy} className="primary">
        Create project{plan.length ? " & " + plan.length + " tasks" : ""}
      </button>
    </form>
  );
}
export function TaskForm({
  url,
  save,
  task,
  data,
  project,
  members,
  self,
}: {
  save: Save;
  url: string;
  task?: Task;
  data: Data;
  project: string;
  members: Member[];
  self: string;
}) {
  const [title, rename] = useState(task?.title ?? "");
  const [dueDate, setDueDate] = useState(task?.due ?? "");
  const [meaning, showMeaning] = useState({ query: "", text: "" });
  const quickDate = (daysAhead: number) => {
    const d = new Date();
    d.setDate(d.getDate() + daysAhead);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };
  async function compare() {
    const q = title.trim();
    showMeaning({ query: q, text: "Comparing task meanings..." });
    try {
      const response = await fetch(url.replace(/board$/, "search"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ op: "semantic", q }),
      });
      if (!response.ok) throw Error();
      const { results } = (await response.json()) as { results: { id: string }[] };
      const candidates = results
        .map((r) =>
          data.tasks.find((t) => t.id === r.id && t.id !== task?.id && t.status !== "Done"),
        )
        .filter(Boolean)
        .slice(0, 3);
      showMeaning({
        query: q,
        text: candidates.length
          ? "Closest open tasks for review · " +
            candidates.map((c) => c!.key + " " + c!.title).join(", ")
          : "No open tasks among the closest matches.",
      });
    } catch {
      showMeaning({ query: q, text: "Comparison unavailable. Try again." });
    }
  }
  const tokens = terms(title);
  const matches =
    title.trim().length < 3
      ? []
      : data.tasks
          .filter(
            (t) =>
              t.id !== task?.id &&
              t.status !== "Done" &&
              (t.title.trim().toLowerCase() === title.trim().toLowerCase() ||
                (tokens.length >= 2 && cosine(tokens, terms(t.title)) >= 0.74)),
          )
          .slice(0, 3);
  const [pid, set] = useState(task?.project || project);
  const downstream = task
    ? dependencyMap(data.tasks.filter((t) => t.project === pid)).trace(task.id)
    : new Set<string>();
  const others = data.tasks.filter((t) => t.project === pid && t.id !== task?.id);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        save({
          ...Object.fromEntries(f),
          kind: "task",
          id: task?.id,
          project: pid,
          after: f.getAll("after").map(String),
        } as Action);
      }}
    >
      <h2>{task ? "Edit " + task.key : "Create a task"}</h2>
      <label>
        Project
        <select value={pid} onChange={(e) => set(e.target.value)} disabled={!!task}>
          {data.projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.title}
            </option>
          ))}
        </select>
      </label>
      <label>
        Task name
        <input
          name="title"
          required
          maxLength={200}
          value={title}
          onChange={(e) => rename(e.target.value)}
        />
        {matches.length > 0 && (
          <small role="status">
            Similar work · {matches.map((t) => t.key + " " + t.title).join(", ")}
          </small>
        )}
      </label>
      {title.trim().length < 3 && <p>Enter at least 3 characters to check for similar tasks.</p>}
      <button type="button" disabled={title.trim().length < 3} onClick={compare}>
        Check for similar tasks
      </button>
      {meaning.query === title.trim() && meaning.text && <p role="status">{meaning.text}</p>}
      <label>
        Description
        <textarea name="body" defaultValue={task?.body} />
      </label>
      <div className="pair">
        <label>
          Owner
          <select name="owner" defaultValue={task?.owner ?? self}>
            <option value="">Unassigned</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Due date
          <input
            type="date"
            name="due"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
          />
          <span className="actions" style={{ marginTop: 4 }}>
            <button type="button" onClick={() => setDueDate(quickDate(0))}>
              Today
            </button>
            <button type="button" onClick={() => setDueDate(quickDate(1))}>
              Tomorrow
            </button>
            <button type="button" onClick={() => setDueDate(quickDate(7))}>
              Next week
            </button>
            {dueDate && (
              <button type="button" onClick={() => setDueDate("")}>
                Clear
              </button>
            )}
          </span>
        </label>
        <label>
          Estimated workdays
          <input
            type="number"
            min={1}
            max={365}
            name="duration"
            defaultValue={task?.duration ?? 1}
            required
          />
        </label>
        <label>
          Status
          <select name="status" defaultValue={task?.status}>
            {["To do", "Doing", "Blocked", "Done"].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        <label>
          Priority
          <select name="priority" defaultValue={task?.priority}>
            {["Normal", "High", "Low"].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
      </div>
      {!!others.length && (
        <>
          <label>
            Subtask of
            <select name="parent" defaultValue={task?.parent}>
              <option value="">No parent</option>
              {others
                .filter((t) => !t.parent)
                .map((t) => (
                  <option value={t.id} key={t.id}>
                    {t.title}
                  </option>
                ))}
            </select>
          </label>
          <details open={!!task}>
            <summary>Waiting for other tasks?</summary>
            <p>Link work that must finish first. A delay can affect this task’s due date.</p>
            {others.map((t) => (
              <label key={t.id}>
                <input
                  type="checkbox"
                  name="after"
                  value={t.id}
                  disabled={downstream.has(t.id)}
                  defaultChecked={task?.after.includes(t.id)}
                />{" "}
                {t.title}
                {downstream.has(t.id) && " (already depends on this task)"}
              </label>
            ))}
          </details>
        </>
      )}
      <button className="primary">{task ? "Save changes" : "Create task"}</button>
    </form>
  );
}
export function NoteForm({
  audioWorkspace,
  save,
  note,
  type,
  project,
}: {
  save: Save;
  audioWorkspace?: string;
  note?: Note;
  type: Note["type"];
  project: string;
}) {
  const controller=useRef<AbortController|null>(null);
  useEffect(()=>()=>controller.current?.abort(),[]);
  const [resume, progress] = useState(0);
  const [audio, pick] = useState<File>(),
    [consent, grant] = useState(false),
    [info, tell] = useState(""),
    [recording, wait] = useState(false);
  const [body, set] = useState(note?.body || ""),
    [title, name] = useState(note?.title || "");
  const meeting = type === "Meetings",
    parsed = meeting ? parseMeetingTranscript(body) : null;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        save({
          kind: "note",
          id: note?.id,
          type,
          title,
          body,
          project,
          due: String(f.get("due") || ""),
          actions: f.getAll("action").map(String),
        });
      }}
    >
      <h2>
        {note ? "Edit" : "New"} {meeting ? "meeting" : "document"}
      </h2>
      <label>
        Title
        <input required value={title} onChange={(e) => name(e.target.value)} />
      </label>
      {meeting && (
        <label>
          Meeting date
          <input name="due" defaultValue={note?.due} type="date" />
        </label>
      )}
      {meeting && audioWorkspace && (
        <details>
          <summary>Transcribe a recording</summary>
          <p>
            MP3 or WAV up to 32 MiB. Larger files are split locally into 90-second clips up to 20
            minutes. Each clip uses one AI request. Speaker labels restart per clip. Check speaker
            labels and wording before saving.
          </p>
          <input
            aria-label="Meeting recording"
            disabled={recording}
            type="file"
            accept=".mp3,.wav"
            onChange={(e) => {
              pick(e.target.files?.[0]);
              progress(0);
              grant(false);
              tell("");
            }}
          />
          <label>
            <input
              type="checkbox"
              checked={consent}
              disabled={recording}
              onChange={(e) => grant(e.target.checked)}
            />{" "}
            I have permission to send this recording to Google&apos;s AI service for transcription.
          </label>
          <button
            type="button"
            disabled={recording || !consent || !audio}
            onClick={async () => {
              if (!audio || audio.size > 33554432 || !audio.size)
                return tell("Choose a recording up to 32 MiB.");
              wait(true);
              tell("Transcribing…");
              try {
                const request=new AbortController();controller.current=request;
                const parts = await clips(audio);
                let accumulated = body;
                for (let i = resume; i < parts.length; i++) {
                  tell("Transcribing clip " + (i + 1) + " of " + parts.length);
                  const res = await fetch(
                    "/api/workspaces/" + encodeURIComponent(audioWorkspace) + "/board",
                    {
                      method: "POST",
                      body: parts[i]!,signal:request.signal,
                      headers: {
                        "Content-Type": "application/octet-stream",
                        "X-Strata-Audio-Consent": "granted",
                      },
                    },
                  );
                  if (!res.ok)
                    return tell(
                      res.status === 429
                        ? "AI usage limit reached."
                        : "Check the format or try a shorter clip. You can also paste your transcript.",
                    );
                  const { text } = await res.json();
                  if ((accumulated + "\n" + text).length > 24000)
                    return tell("The combined transcript is too long. Use a shorter clip.");
                  accumulated = (accumulated + "\n" + text).trim();
                  set(accumulated);
                  progress(i + 1);
                }
                progress(0);
                pick(undefined);
                tell("Added for review. Save when ready.");
              } catch {
                tell("Transcription unavailable. Paste notes or retry.");
              } finally {
                wait(false);
                grant(false);
              }
            }}
          >
            {resume ? "Resume transcription" : "Transcribe recording"}
          </button>
          {recording&&<button type="button" onClick={()=>controller.current?.abort()}>Stop transcription</button>}<p role="status">{info}</p>
        </details>
      )}
      {meeting && !recording && (
        <Dictate append={(s) => set((b) => (b + "\n" + s).trim().slice(0, 24000))} />
      )}
      <label>
        {meeting ? "Transcript or notes" : "Content"}
        <textarea
          readOnly={recording}
          rows={8}
          maxLength={24000}
          placeholder={
            meeting
              ? "Maya: We agreed to ship on Friday.\nAlex: I will test the checkout."
              : "Share the context behind this project…"
          }
          value={body}
          onChange={(e) => set(e.target.value)}
        />
      </label>
      {parsed && (
        <>
          <p>
            Review suggestions from the transcript. Only checked actions become tasks assigned to
            you.
          </p>
          {parsed.decisions.map((d) => (
            <p key={d.id}>Decision · {d.text}</p>
          ))}
          {parsed.actions.map((d) => (
            <label key={d.text}>
              <input name="action" type="checkbox" value={d.text} /> {d.text}
            </label>
          ))}
          {!parsed.actions.length && <p>Use “I will…” on a separate line to propose an action.</p>}
        </>
      )}
      {note?.versions.map((v, i) => (
        <details key={i}>
          <summary>Earlier version {note.versions.length - i}</summary>
          <p>{v}</p>
          <button disabled={recording} type="button" onClick={() => set(v)}>
            Restore to editor
          </button>
        </details>
      ))}
      <button disabled={recording} className="primary">
        Save {meeting ? "meeting" : "document"}
      </button>
    </form>
  );
}
export function InviteForm({ id }: { id: string }) {
  const [link, set] = useState(""),
    [message, show] = useState(""),
    [busy, wait] = useState(false);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        const email = form.get("email"),
          sendEmail = form.has("sendEmail");
        wait(true);
        set("");
        show("");
        try {
          const res = await fetch("/api/onboarding/invite", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ workspaceId: id, email, sendEmail }),
          });
          const r = await res.json();
          if (!res.ok) throw Error(r.error.message);
          set(r.inviteUrl);
          if (sendEmail)
            show(r.emailed ? "Invitation sent" : "Email not confirmed. Share the link privately.");
        } catch (e) {
          show((e as Error).message);
        } finally {
          wait(false);
        }
      }}
    >
      <h2>Invite a teammate</h2>
      <p>
        Share the link privately. Only someone signed in with the invited address can accept it
        within seven days.
      </p>
      <label>
        Email address
        <input name="email" type="email" required />
      </label>
      <label className="flex gap-2">
        <input type="checkbox" name="sendEmail" /> Email invitation
      </label>
      <button disabled={busy} className="primary">
        Create invitation link
      </button>
      {link && (
        <>
          <input
            readOnly
            aria-label="Invitation link"
            value={link}
            onFocus={(e) => e.target.select()}
          />
          <button
            type="button"
            onClick={() =>
              navigator.clipboard
                .writeText(link)
                .then(() => show("Copied"))
                .catch(() => show("Select the link above and copy it."))
            }
          >
            Copy link
          </button>
        </>
      )}
      <p role="status">{message}</p>
    </form>
  );
}
