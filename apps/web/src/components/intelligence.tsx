"use client";
import { watch } from "@/lib/assistant-operations";
import { useMemo, useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Check,
  ChevronRight,
  Copy,
  History,
  Maximize2,
  Minimize2,
  Plus,
  Send,
  ThumbsDown,
  ThumbsUp,
  X,
  GitBranch,
  CalendarClock,
  BookOpen,
  Bookmark,
} from "lucide-react";
import { AssistantMark } from "./assistant-mark";
import type { Data, Member } from "@/lib/team";
import type { Finding, Question } from "@/lib/investigate";
import type { Plan, Scenario } from "@/lib/intelligence-schedule";

type Turn = { query: string; result: Finding; version: number; elapsed: number };
type Saved = { key: string; name: string; plan: Plan };
type Previous = { query: string; summary: string; at: string; context: Partial<Question> };
type Metrics = {
  counts: { _id: { op: string; state: string }; n: number }[];
  stats: { _id: string; n: number; avg: number }[];
};
type Preview = {
  edit?: string;
  assignment?: { title: string; from: string; to: string };
  key: string;
  version: number;
  plan?: Plan;
  meeting?: { titles: string[] };
};
type Props = {
  workspace: string;
  data: Data;
  initialProject: string;
  me: string;
  members: Member[];
  view: string;
  ai: boolean;
  openRecord: (id: string) => void;
  refresh: () => void;
  start: () => void;
};
const display = (s: string) =>
  s
    ? new Intl.DateTimeFormat("en", {
        month: "short",
        day: "numeric",
        year: "numeric",
        timeZone: "UTC",
      }).format(new Date(s + "T12:00Z"))
    : "Unscheduled";
function Schedule({ plan, source }: { plan: Plan; source: (id: string) => void }) {
  const [active, pick] = useState(""),
    [all, expand] = useState(false);
  const focus = plan.impacts.find((c) => c.id === active) ?? plan.impacts[0];
  return (
    <div className="ix-schedule">
      <div className="ix-dates">
        {[
          ["Project target", plan.deadline],
          ["Last dated task", plan.baseline],
          ["Simulated finish", plan.finish],
        ].map(([title, d]) => (
          <div key={title}>
            <small>{title}</small>
            <strong>{display(d!)}</strong>
          </div>
        ))}
      </div>
      <p>
        {plan.delta === null
          ? "No comparable dates"
          : plan.delta === 0
            ? "Same finish as baseline"
            : plan.delta +
              (plan.delta === 1 ? " working day" : " working days") +
              " later than baseline"}
        {plan.late !== null
          ? " · " +
            (plan.late > 0
              ? plan.late + (plan.late === 1 ? " working day" : " working days") + " past target"
              : "Within target")
          : ""}
      </p>
      <div className="ix-path" aria-label="Inspect changed tasks">
        {plan.impacts.map((c) => (
          <button
            type="button"
            key={c.id}
            aria-pressed={focus === c}
            data-related={focus?.after.includes(c.id) || c.after.includes(focus?.id ?? "")}
            onClick={() => pick(c.id)}
          >
            <small>
              {c.direct ? "Estimate" : c.after.length ? "Dependent" : "Scope"} · {c.key}
            </small>
            {c.title}
          </button>
        ))}
      </div>
      {focus && (
        <button className="ix-source" onClick={() => source(focus.id)}>
          <GitBranch size={16} />
          <span>
            {focus.title} · {focus.status}
            <small>
              {focus.after.length
                ? "Depends on " +
                  plan.impacts
                    .filter((c) => focus.after.includes(c.id))
                    .map((c) => c.title)
                    .join(", ")
                : "No changed prerequisites"}{" "}
              · {focus.who}
            </small>
          </span>
          <ChevronRight size={15} />
        </button>
      )}
      <div className="ix-table">
        {plan.impacts.slice(0, all ? undefined : 6).map((c) => (
          <div key={c.id}>
            <div>
              <b>{c.title}</b>
              <small>
                {c.who}
                {c.previousOwner !== c.owner ? " → " + c.next : ""}
              </small>
            </div>
            <span>
              Committed
              <br />
              {display(c.from)}
            </span>
            <ArrowRight size={14} />
            <span>
              Proposed
              <br />
              {display(c.to)}
            </span>
          </div>
        ))}
      </div>
      {plan.impacts.length > 6 && (
        <button aria-expanded={all} onClick={() => expand(!all)}>
          {all ? "Show fewer" : "Show all " + plan.impacts.length + " changes"}
        </button>
      )}
      <p>
        {plan.reason} {plan.caution}
      </p>
      {plan.inferred && (
        <p>
          Missing duration estimates use the board’s one-working-day default. This is a conditional
          forecast.
        </p>
      )}
      {!plan.complete && <p>Undated work is excluded from the baseline.</p>}
      {plan.conflict && (
        <p role="alert">
          Other proposals are pending in this project. Review them in Approvals first.
        </p>
      )}
    </div>
  );
}

export function Intelligence({
  workspace,
  data,
  initialProject,
  me,
  members,
  view,
  ai,
  openRecord,
  refresh,
  start,
}: Props) {
  const [open, setOpen] = useState(false),
    [wide, resize] = useState(false),
    [project, select] = useState(initialProject),
    [input, type] = useState(""),
    [turns, history] = useState<Turn[]>([]),
    [step, status] = useState(""),
    [error, fail] = useState(""),
    [selected, choose] = useState<Plan>(),
    [preview, review] = useState<Preview>(),
    [date, change] = useState(""),
    [focus, pick] = useState(""),
    [saved, store] = useState<Saved[]>([]),
    [label, name] = useState(""),
    [receipt, done] = useState<{ summary: string; target: string; undoKey?: string }>(),
    [past, setPast] = useState<Previous[]>(),
    [metrics, setMetrics] = useState<Metrics>(),
    [undoing, setUndoing] = useState(false),
    [deleting, setDeleting] = useState(false),
    [allowAI, consent] = useState(false),
    [actions, setActions] = useState<string[]>([]),
    [msg, notify] = useState(""),
    [feedback, rate] = useState(false),
    [last, retry] = useState(""),
    [shelf, showShelf] = useState(false);
  const box = useRef<HTMLDialogElement>(null),
    scroll = useRef<HTMLDivElement>(null),
    cancel = useRef<AbortController | null>(null),
    lock = useRef(false);
  const current = data.projects.find((p) => p.id === project),
    admin = ["owner", "admin"].includes(members.find((m) => m.id === me)?.role ?? "");
  const signals = useMemo(
    () => (open && current ? watch(data, project, members) : []),
    [open, current, data, project, members],
  );
  const latest = turns.at(-1),
    result = latest?.result,
    stale = !!latest && latest.version !== data.version;
  const endpoint = "/api/workspaces/" + encodeURIComponent(workspace) + "/intelligence";
  const tasks = data.tasks.filter((t) => t.project === project && t.status !== "Done");
  const prompts: Record<string, string> = {
    Meetings: "Summarize the last meeting",
    Documents: "Find project requirements",
    "Team chat": "Why are we delayed?",
    "My tasks": "What should I work on today?",
    Members: "Who has the most pending work?",
    Overview: "Show project health",
    Inbox: "What changed and why?",
    Approvals: "Explain pending approvals",
    Calendar: "Which of my tasks are overdue?",
  };
  function clear() {
    cancel.current?.abort();
    history([]);
    setPast(undefined);
    setMetrics(undefined);
    setUndoing(false);
    setDeleting(false);
    review(undefined);
    choose(undefined);
    pick("");
    type("");
    change("");
    done(undefined);
    fail("");
    notify("");
    retry("");
    rate(false);
    setActions([]);
    name("");
    showShelf(false);
    consent(false);
  }
  function launch() {
    if (!current || (initialProject !== project && view === "Projects")) {
      clear();
      select(initialProject);
      store([]);
    }
    setOpen(true);
  }
  function hide() {
    if (lock.current) return;
    cancel.current?.abort();
    box.current?.close();
    setOpen(false);
  }
  function source(id: string) {
    if (lock.current) return;
    hide();
    openRecord(id);
  }
  useEffect(() => {
    if (open) box.current?.showModal();
    return () => cancel.current?.abort();
  }, [open]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        (e.ctrlKey || e.metaKey) &&
        e.key.toLowerCase() === "j" &&
        !document.querySelector("dialog[open],[data-workspace-tour]")
      ) {
        e.preventDefault();
        launch();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  useEffect(() => {
    if (scroll.current) scroll.current.scrollTop = 0;
  }, [latest, receipt, preview, project, shelf, past, metrics]);
  async function request(body: object, signal?: AbortSignal) {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: signal ?? AbortSignal.timeout(25000),
      cache: "no-store",
    });
    if (!response.ok) {
      const json = await response.json().catch(() => ({}));
      if (response.status === 409) refresh();
      throw Error(
        json.message ??
          (response.status === 403
            ? "You don’t have access to this action."
            : "Couldn’t complete the request. Refresh and check activity before retrying."),
      );
    }
    return response;
  }
  async function json(body: object) {
    return (await request(body)).json();
  }
  async function perform(text: string, work: () => Promise<void>) {
    if (lock.current || step) return;
    lock.current = true;
    fail("");
    notify("");
    status(text);
    try {
      await work();
    } catch (e) {
      fail(
        e instanceof Error && e.name === "Error"
          ? e.message
          : "Connection interrupted. Check the activity record before retrying.",
      );
    } finally {
      status("");
      lock.current = false;
    }
  }
  async function ask(text: string, task = focus, memory?: Partial<Question>) {
    if (step || !text.trim() || !current) return;
    const abort = new AbortController();
    cancel.current = abort;
    const query: Question = {
      text: text.trim(),
      project,
      task: task || undefined,
      selected: selected?.input.mode,
      noTransfer: result?.noTransfer,
      deadlineFirst: result?.deadlineFirst,
      estimate: selected?.input.task === task ? selected.input.date : undefined,
      ...(memory
        ? {
            task: memory.task,
            selected: memory.selected,
            estimate: memory.estimate,
            noTransfer: memory.noTransfer,
            deadlineFirst: memory.deadlineFirst,
          }
        : {}),
      ai: allowAI,
    };
    setPast(undefined);
    setMetrics(undefined);
    setUndoing(false);
    setDeleting(false);
    status("Checking project access");
    retry(text);
    fail("");
    notify("");
    done(undefined);
    review(undefined);
    showShelf(false);
    type("");
    rate(false);
    try {
      const response = await request(
        { op: "ask", question: query, version: data.version },
        AbortSignal.any([abort.signal, AbortSignal.timeout(25000)]),
      );
      const reader = response.body!.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = "",
        received = false;
      while (true) {
        const part = await reader.read();
        if (part.done) break;
        buffer += part.value;
        const lines = buffer.split("\n");
        buffer = lines.pop()!;
        for (const line of lines) {
          const event = JSON.parse(line);
          if (event.message) throw Error(event.message);
          if (event.step) status(event.step);
          if (event.result && !abort.signal.aborted) {
            const finding: Finding = event.result;
            received = true;
            history((old) => [
              ...old.slice(-19),
              { query: text, result: finding, version: event.version, elapsed: event.elapsed },
            ]);
            const plan = finding.plans.find((p) => p.input.mode === finding.selected);
            choose(plan);
            change(plan?.input.date ?? "");
            pick(finding.task ?? task);
            setActions(finding.actions ?? []);
          }
        }
      }
      if (!received && !abort.signal.aborted)
        throw Error("Investigation interrupted. Retry when connected.");
    } catch (e) {
      if (!abort.signal.aborted)
        fail(
          e instanceof Error && e.name === "Error"
            ? e.message
            : "Investigation interrupted. Retry when connected.",
        );
    } finally {
      if (cancel.current === abort) {
        cancel.current = null;
        status("");
      }
    }
  }
  function viewPlan(p: Plan) {
    choose(p);
    change(p.input.date);
    pick(p.input.task);
    review(undefined);
    showShelf(false);
    notify("");
    fail("");
    done(undefined);
  }
  function prepare(s: Scenario) {
    void perform("Recalculating the proposal", async () => {
      const response = await json({ op: "preview", version: data.version, scenario: s });
      viewPlan(response.plan);
      review(response);
    });
  }
  function confirm(choice: "Approve" | "Reject" | "Submit" | "Create" | "Assign" | "Edit") {
    if (!preview || preview.version !== data.version) return;
    void perform("Verifying the decision", async () => {
      const key = preview.key;
      review(undefined);
      const r = await json({ op: "confirm", choice, key });
      if (!r.verified) throw Error("Check project activity before continuing.");
      done(r);
      choose(undefined);
      pick("");
      refresh();
    });
  }
  async function load() {
    const r = await json({ op: "list", project });
    store(r.items);
    showShelf(true);
  }
  function manage(op: string, key?: string) {
    void perform("Updating private scenarios", async () => {
      await json({
        op,
        key,
        version: data.version,
        scenario: selected?.input,
        name: label.trim() || selected?.name,
      });
      name("");
      await load();
    });
  }
  const plan = preview?.plan ?? selected;
  const task = tasks.find((t) => t.id === focus);
  const outdated = !!plan && plan.version !== data.version;
  const choices = [
    ...new Set([
      prompts[view] ?? "Why are we delayed?",
      "What should I work on today?",
      "Who has the most pending work?",
      "What changed and why?",
      "Summarize the last meeting",
      "Find project requirements",
    ]),
  ];
  return (
    <>
      <button
        type="button"
        title="Strata Assistant (Ctrl or ⌘ J)"
        aria-label="Open Strata Assistant"
        className="ix-trigger"
        onClick={launch}
      >
        <AssistantMark size={22} />
        <span>Ask Strata</span>
      </button>
      {open && (
        <dialog
          className="ix"
          data-wide={wide}
          ref={box}
          data-lenis-prevent
          aria-label="Strata Assistant"
          onCancel={(e) => {
            e.preventDefault();
            hide();
          }}
          onKeyDown={(e) => e.stopPropagation()}
        >
          <div className="ix-head">
            <AssistantMark size={30} state={step ? "thinking" : "idle"} />
            <b>Strata Assistant</b>
            <button
              disabled={!!step}
              onClick={clear}
              title="New conversation"
              aria-label="New conversation"
            >
              <Plus size={17} />
            </button>
            <button
              className="ix-size"
              title="Change width"
              aria-label={wide ? "Collapse assistant" : "Expand assistant"}
              onClick={() => resize(!wide)}
            >
              {wide ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
            </button>
            <button
              disabled={!!step && !cancel.current}
              aria-label="Close assistant"
              title="Close"
              onClick={hide}
            >
              <X size={18} />
            </button>
          </div>
          <div className="ix-scope">
            <select
              aria-label="Assistant project"
              value={project}
              disabled={!!step}
              onChange={(e) => {
                clear();
                select(e.target.value);
                store([]);
              }}
            >
              {data.projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
            <button
              disabled={!current || !!step}
              onClick={() => (shelf ? showShelf(false) : void perform("Loading scenarios", load))}
            >
              <Bookmark size={15} />
              {shelf ? "Back" : "Saved"}
            </button>
          </div>
          <div className="ix-scroll" ref={scroll}>
            {current && !shelf && (
              <div className="ix-tools ix-library">
                <button
                  disabled={!!step}
                  onClick={() =>
                    past
                      ? setPast(undefined)
                      : void perform("Loading private history", async () => {
                          setDeleting(false);
                          setMetrics(undefined);
                          setPast((await json({ op: "history", project })).items);
                        })
                  }
                >
                  <History size={14} />
                  {past ? "Close history" : "History"}
                </button>
                {admin && (
                  <button
                    disabled={!!step}
                    onClick={() =>
                      metrics
                        ? setMetrics(undefined)
                        : void perform("Reading activity", async () => {
                            setPast(undefined);
                            setMetrics(await json({ op: "metrics" }));
                          })
                    }
                  >
                    {metrics ? "Close insights" : "Insights"}
                  </button>
                )}
              </div>
            )}
            {current && !shelf && past && (
              <section className="ix-block">
                <h2>Private history</h2>
                <p>
                  Last 20 exchanges in this project. Automatically deleted after 30 days. Resume
                  checks current records again.
                </p>
                {!past.length ? (
                  <p>No saved conversations.</p>
                ) : (
                  <>
                    <button
                      disabled={!!step}
                      onClick={() =>
                        deleting
                          ? void perform("Deleting history", async () => {
                              await json({ op: "forget", project });
                              clear();
                            })
                          : setDeleting(true)
                      }
                    >
                      {deleting ? "Confirm delete history" : "Delete history"}
                    </button>
                    {deleting && <button onClick={() => setDeleting(false)}>Cancel</button>}
                  </>
                )}
                {past.map((h, i) => (
                  <details key={i}>
                    <summary>{h.query}</summary>
                    <small>{h.at.slice(0, 10)}</small>
                    <p>{h.summary}</p>
                    <button
                      disabled={!!step}
                      onClick={() => ask(h.query, h.context.task, h.context)}
                    >
                      Resume with current data
                    </button>
                  </details>
                ))}
              </section>
            )}
            {current && !shelf && admin && metrics && (
              <section className="ix-block">
                <small>Workspace · Last 7 days</small>
                <h2>Assistant insights</h2>
                <p>Answer paths and mean server processing time</p>
                {metrics.stats.map((s) => (
                  <p key={s._id}>
                    <b>{s._id}</b> · {s.n} answers · {Math.round(s.avg)} ms
                  </p>
                ))}
                {!metrics.stats.length && <p>No answers recorded yet.</p>}
                <small>Requests and feedback</small>
                {metrics.counts.map((c) => (
                  <p key={c._id.op + c._id.state}>
                    {c._id.op.replace(/^Assistant . /, "")} · {c._id.state} <b>{c.n}</b>
                  </p>
                ))}
              </section>
            )}
            {error && (
              <div role="alert">
                {error} {last && <button onClick={() => ask(last)}>Retry investigation</button>}
              </div>
            )}
            {msg && <p role="status">{msg}</p>}
            {!current ? (
              <div className="ix-intro">
                <h2>Start with a project</h2>
                <p>Create a project to investigate its tasks and deadlines.</p>
                <button
                  onClick={() => {
                    hide();
                    start();
                  }}
                >
                  Create project
                </button>
              </div>
            ) : shelf ? (
              <>
                <h2>Saved scenarios</h2>
                <p>
                  Private to you for 30 days. Changing the workspace revision requires a new
                  preview.
                </p>
                <input
                  aria-label="Scenario name"
                  value={label}
                  maxLength={64}
                  placeholder="New name"
                  onChange={(e) => name(e.target.value)}
                />
                {!saved.length && <p>No saved scenarios in this project.</p>}
                {saved.map((s) => (
                  <div className="ix-block" key={s.key}>
                    <b>{s.name}</b>
                    <p>
                      {s.plan.name} · {display(s.plan.finish)} ·{" "}
                      {s.plan.version !== data.version ? "Outdated" : "Current"}
                    </p>
                    <div className="ix-tools">
                      <button onClick={() => viewPlan(s.plan)}>Inspect</button>
                      <button disabled={!label.trim()} onClick={() => manage("rename", s.key)}>
                        Rename
                      </button>
                      <button
                        disabled={s.plan.version !== data.version}
                        onClick={() =>
                          void perform("Duplicating", async () => {
                            await json({
                              op: "save",
                              version: data.version,
                              scenario: s.plan.input,
                              name: ("Copy of " + s.name).slice(0, 64),
                            });
                            await load();
                          })
                        }
                      >
                        Duplicate
                      </button>
                      <button onClick={() => manage("discard", s.key)}>Discard</button>
                    </div>
                  </div>
                ))}
              </>
            ) : (
              <>
                {receipt && (
                  <div className="ix-receipt">
                    <Check size={16} /> {receipt.summary}
                    {receipt.undoKey && admin && (
                      <div className="ix-tools">
                        {undoing && (
                          <p>
                            Restore the previous board state? Activity and notifications remain.
                            Available for 15 minutes until the next board change.
                          </p>
                        )}
                        <button
                          disabled={!!step}
                          onClick={() =>
                            undoing
                              ? void perform("Restoring previous state", async () => {
                                  const r = await json({ op: "undo", key: receipt.undoKey });
                                  done(r);
                                  setUndoing(false);
                                  refresh();
                                })
                              : setUndoing(true)
                          }
                        >
                          {undoing ? "Confirm undo" : "Undo change"}
                        </button>
                        {undoing && <button onClick={() => setUndoing(false)}>Keep change</button>}
                      </div>
                    )}
                    {receipt.undoKey && (
                      <button onClick={() => source(receipt.target)}>
                        Open record <ArrowRight size={14} />
                      </button>
                    )}
                    <button onClick={() => ask("What changed and why?")}>Explain decision</button>
                  </div>
                )}
                {turns.length > 1 && (
                  <details>
                    <summary>
                      <History size={14} /> Earlier questions · {turns.length - 1}
                    </summary>
                    {turns.slice(0, -1).map((turn, i) => (
                      <div key={i}>
                        <b>{turn.query}</b>
                        <p>{turn.result.text}</p>
                        <button onClick={() => ask(turn.query, turn.result.task ?? "")}>
                          Ask again
                        </button>
                      </div>
                    ))}
                  </details>
                )}
                {!result && !plan && !step && (
                  <div className="ix-intro">
                    <small>Project intelligence · {view}</small>
                    <h2>What needs attention?</h2>
                    {signals.length > 0 && (
                      <section className="ix-block">
                        <small>Live recovery plans · Earliest dated finish</small>
                        {signals.map((s, i) => (
                          <button
                            key={i}
                            onClick={() => ask("Can we recover the deadline?", s.task)}
                          >
                            <span>
                              <b>{s.title}</b>
                              <br />
                              {s.detail}
                            </span>
                            <ChevronRight size={16} />
                          </button>
                        ))}
                        <p>Recalculated as the board changes. Approval required.</p>
                      </section>
                    )}
                    <p>
                      History is private for 30 days. Try “Create task Check retries” or “Mark STR-1
                      done”.
                    </p>
                    <p>
                      Trace a blocker, explore a different finish date or review a decision. Only
                      you can confirm a change.
                    </p>
                    {choices.map((t) => (
                      <button key={t} onClick={() => ask(t)}>
                        {t}
                        <ArrowRight size={16} />
                      </button>
                    ))}
                  </div>
                )}
                {result && !receipt && (
                  <>
                    <div className="ix-query">{latest.query}</div>
                    <small>Workspace analysis · {latest.elapsed} ms</small>
                    <h2>{result.heading}</h2>
                    <p>{result.text}</p>
                    {result.edit && (
                      <button
                        disabled={stale || !!step}
                        className="primary"
                        onClick={() =>
                          void perform("Validating task change", async () =>
                            review(
                              await json({
                                op: "edit",
                                question: { project, text: latest.query, task: focus || undefined },
                                version: data.version,
                              }),
                            ),
                          )
                        }
                      >
                        Preview task change
                      </button>
                    )}
                    {result.assignment && (
                      <button
                        className="primary"
                        disabled={stale || !!step}
                        onClick={() =>
                          void perform("Checking task ownership", async () =>
                            review(
                              await json({
                                op: "assign",
                                version: data.version,
                                project,
                                ...result.assignment,
                              }),
                            ),
                          )
                        }
                      >
                        Preview assignment
                      </button>
                    )}
                    {stale && (
                      <p role="alert">
                        The workspace changed.{" "}
                        <button onClick={() => ask(latest.query)}>Refresh answer</button>
                      </p>
                    )}
                    {result.ai && (
                      <div className="ix-block">
                        <b>Optional AI interpretation</b>
                        <p>{result.ai}</p>
                        {result.citations?.map((c, i) => (
                          <button key={i} onClick={() => source(c.id)}>
                            “{c.quote}”
                          </button>
                        ))}
                      </div>
                    )}
                    {result.plans.length > 0 && (
                      <div className="ix-options">
                        {result.plans.map((p, i) => (
                          <button
                            key={p.input.mode}
                            aria-pressed={plan?.input.mode === p.input.mode}
                            onClick={() => viewPlan(p)}
                          >
                            <small>
                              Option {i + 1} ·{" "}
                              {p.input.mode === "forecast" ? "Review estimate" : "Needs agreement"}
                            </small>
                            <b>{p.name}</b>
                            {p.input.mode === result.recommended && (
                              <span>
                                Suggested ·{" "}
                                {result.deadlineFirst ? "earliest finish" : "fewest handoffs"}
                              </span>
                            )}
                            <span>
                              {display(p.finish)} · {p.impacts.length} affected
                            </span>
                            <span>{p.caution}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </>
                )}
                {plan && (
                  <div className="ix-block">
                    <small>
                      <CalendarClock size={14} /> {preview ? "Decision preview" : "Simulation only"}
                    </small>
                    <h3>{plan.name}</h3>
                    <Schedule key={plan.input.mode + plan.input.date} plan={plan} source={source} />
                    {outdated && (
                      <p role="alert">Outdated snapshot. Recalculate against the current board.</p>
                    )}
                    <label>
                      Estimated finish for{" "}
                      {tasks.find((t) => t.id === plan.input.task)?.title ?? "reported task"}
                      <input
                        type="date"
                        value={date}
                        onChange={(e) => {
                          change(e.target.value);
                          review(undefined);
                        }}
                      />
                    </label>
                    <div className="ix-tools">
                      <button
                        disabled={!date || !!step || (!outdated && plan.conflict)}
                        className="primary"
                        onClick={() => prepare({ ...plan.input, date })}
                      >
                        {outdated || date !== plan.input.date
                          ? "Recalculate proposal"
                          : "Prepare change proposal"}
                      </button>
                      <button
                        disabled={!!step || outdated || date !== plan.input.date}
                        onClick={() => manage("save")}
                      >
                        <Bookmark size={15} />
                        Save scenario
                      </button>
                    </div>
                  </div>
                )}
                {result?.note && result.actions?.length && !receipt ? (
                  <div className="ix-block">
                    <h3>Suggested tasks</h3>
                    {actions.map((a, i) => (
                      <div className="ix-tools" key={i}>
                        <input
                          aria-label={"Action " + (i + 1)}
                          value={a}
                          maxLength={200}
                          onChange={(e) => {
                            review(undefined);
                            setActions(actions.map((v, j) => (j === i ? e.target.value : v)));
                          }}
                        />
                        <button
                          aria-label={"Remove action " + (i + 1)}
                          onClick={() => {
                            review(undefined);
                            setActions(actions.filter((_, j) => j !== i));
                          }}
                        >
                          <X size={16} />
                        </button>
                      </div>
                    ))}
                    <button
                      disabled={!!step || stale || !actions.length}
                      onClick={() =>
                        void perform("Checking follow-ups", async () =>
                          review(
                            await json({
                              op: "actions",
                              version: data.version,
                              project,
                              note: result.note,
                              titles: actions,
                            }),
                          ),
                        )
                      }
                    >
                      Preview meeting tasks
                    </button>
                  </div>
                ) : null}
                {preview && (
                  <div className="ix-decision">
                    <small>Explicit confirmation</small>
                    {preview.edit ? (
                      <>
                        <h3>Review task change</h3>
                        <p>{preview.edit}</p>
                      </>
                    ) : preview.assignment ? (
                      <>
                        <h3>{preview.assignment.title}</h3>
                        <p>
                          Owner · {preview.assignment.from} → {preview.assignment.to}. Dates stay
                          unchanged.
                        </p>
                      </>
                    ) : preview.meeting ? (
                      <>
                        <h3>
                          Create {preview.meeting.titles.length}{" "}
                          {preview.meeting.titles.length === 1 ? "task" : "tasks"} assigned to you
                        </h3>
                        {preview.meeting.titles.map((t) => (
                          <p key={t}>{t} · To do · No date</p>
                        ))}
                      </>
                    ) : (
                      <>
                        <h3>
                          {plan?.input.risk
                            ? "Approve this exact schedule?"
                            : "Submit this estimate to Approvals?"}
                        </h3>
                        <p>
                          {plan?.input.risk
                            ? "This updates the listed dates and any shown owner change together. Reject declines the original report."
                            : "This posts an estimate to Team chat. Dates stay unchanged until review."}
                        </p>
                      </>
                    )}
                    {preview.version !== data.version ? (
                      <p>Board changed. Prepare a fresh preview.</p>
                    ) : !admin ? (
                      <p>View only. An owner or admin must confirm.</p>
                    ) : (
                      <div className="ix-tools">
                        <button
                          disabled={!!step}
                          className="primary"
                          onClick={() =>
                            confirm(
                              preview.edit
                                ? "Edit"
                                : preview.assignment
                                  ? "Assign"
                                  : preview.meeting
                                    ? "Create"
                                    : plan?.input.risk
                                      ? "Approve"
                                      : "Submit",
                            )
                          }
                        >
                          {preview.edit
                            ? "Confirm task change"
                            : preview.assignment
                              ? "Confirm reassignment"
                              : preview.meeting
                                ? "Create " +
                                  preview.meeting.titles.length +
                                  (preview.meeting.titles.length === 1 ? " task" : " tasks")
                                : plan?.input.risk
                                  ? "Apply " + plan.impacts.length + " task changes"
                                  : "Send for approval"}
                        </button>
                        {plan?.input.risk && (
                          <button disabled={!!step} onClick={() => confirm("Reject")}>
                            Reject report
                          </button>
                        )}
                      </div>
                    )}
                    <button disabled={!!step} onClick={() => review(undefined)}>
                      Cancel preview
                    </button>
                  </div>
                )}
                {result && !receipt && (
                  <>
                    {result.refs.length > 0 && (
                      <div className="ix-evidence">
                        <small>
                          <BookOpen size={14} /> Evidence & records
                        </small>
                        {result.refs.map((r, i) => (
                          <div key={i}>
                            <button
                              disabled={!r.id}
                              className="ix-source"
                              onClick={() => source(r.id)}
                            >
                              <span>
                                <small>{r.kind}</small>
                                <b>{r.title}</b>
                                <span>{r.detail}</span>
                              </span>
                              {r.id && <ChevronRight size={17} />}
                            </button>
                            {result.heading === "Choose a task" && (
                              <button onClick={() => ask("Investigate this delay", r.id)}>
                                Investigate
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                    <div className="ix-tools">
                      <button
                        title="Copy answer"
                        onClick={async () => {
                          try {
                            await navigator.clipboard.writeText(
                              result.heading + "\n" + result.text,
                            );
                            notify("Copied answer");
                          } catch {
                            notify("Select the answer to copy it manually.");
                          }
                        }}
                      >
                        <Copy size={14} />
                        Copy
                      </button>
                      {feedback
                        ? "Feedback recorded"
                        : [true, false].map((v) => (
                            <button
                              key={String(v)}
                              aria-label={v ? "Helpful" : "Not helpful"}
                              onClick={() =>
                                void perform("Saving feedback", async () => {
                                  await json({ op: "feedback", helpful: v });
                                  rate(true);
                                })
                              }
                            >
                              {v ? <ThumbsUp size={15} /> : <ThumbsDown size={15} />}
                            </button>
                          ))}
                    </div>
                    <div className="ix-tools">
                      {result.follow.map((t) => (
                        <button key={t} disabled={!!step} onClick={() => ask(t)}>
                          {t}
                          <ArrowRight size={14} />
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </>
            )}
          </div>
          {current && (
            <div className="ix-compose">
              {step ? (
                <div className="ix-tools" role="status">
                  <span className="working-label">{step}…</span>
                  {cancel.current && <button onClick={() => cancel.current?.abort()}>Stop</button>}
                </div>
              ) : (
                <>
                  <div className="ix-tools ix-focus">
                    <select
                      aria-label="Focus task"
                      value={focus}
                      onChange={(e) => {
                        pick(e.target.value);
                        review(undefined);
                        choose(undefined);
                        change("");
                        history([]);
                        done(undefined);
                      }}
                    >
                      <option value="">Project context</option>
                      {tasks.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.key} · {t.title}
                        </option>
                      ))}
                    </select>
                    {task?.due && !plan && (
                      <button onClick={() => ask("What if this task slips by one working day?")}>
                        Simulate
                      </button>
                    )}
                    {ai && (
                      <label>
                        <input
                          type="checkbox"
                          checked={allowAI}
                          onChange={(e) => consent(e.target.checked)}
                        />{" "}
                        Send search question and up to six excerpts to Gemini for a summary
                      </label>
                    )}
                  </div>
                  {ai && admin && input.trim() && (
                    <details className="ix-draft">
                      <summary>Draft an edit with Gemini</summary>
                      <p>
                        Sends only your typed request. Review the rewritten command before
                        submitting.
                      </p>
                      <button
                        onClick={() =>
                          void perform("Checking the suggested edit", async () => {
                            const r = await json({
                              op: "translate",
                              version: data.version,
                              question: {
                                project,
                                text: input,
                                task: focus || undefined,
                                ai: true,
                              },
                            });
                            type(r.command);
                            notify("Draft only · " + r.summary);
                            review(undefined);
                          })
                        }
                      >
                        Send request to Gemini
                      </button>
                    </details>
                  )}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void ask(input);
                    }}
                  >
                    <input
                      aria-label="Ask Strata"
                      value={input}
                      onChange={(e) => type(e.target.value)}
                      maxLength={500}
                      placeholder="Ask about this project…"
                    />
                    <button className="primary" disabled={!input.trim()} aria-label="Send question">
                      <Send size={18} />
                    </button>
                  </form>
                </>
              )}
            </div>
          )}
        </dialog>
      )}
    </>
  );
}
