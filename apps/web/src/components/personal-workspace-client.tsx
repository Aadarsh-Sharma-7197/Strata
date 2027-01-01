"use client";
import {
  PanelLeft,
  FolderPlus,
  GitBranch,
  CalendarClock,
  History,
  ChevronRight,
} from "lucide-react";
import { District, Quiet, Initial, Options, ChangeMap } from "./workspace-kit";
import { Intelligence as StrataIntelligence } from "./intelligence";
import { TodayHome } from "./today-home";
import { Controls } from "./workspace-controls";
import { MailSettings } from "./mail-settings";
import { RunHistory } from "./run-history";
import { AskGemini } from "./ask-gemini";
import { TeamAccess } from "./team-access";
import { FindWork, Similar } from "./find-work";
import { Intelligence, Planner } from "./planner";
import { Timeline } from "./timeline-plan";
import { DependencyGraph } from "./dependency-graph";
import { ImpactLab, Pulse } from "./impact-lab";
import { Connections } from "./connections";
import { download } from "./load-board";
import { subscribe } from "./events";
import React, { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { StrataWordmark } from "@strata/ui";
import {
  House,
  ListChecks,
  Inbox,
  CalendarDays,
  Sparkles,
  Layers,
  MessageSquare,
  Mic,
  FileText,
  ChartNoAxesCombined,
  TriangleAlert,
  CheckCheck,
  Users,
  Plug,
  Settings,
  Menu,
  X,
  Plus,
  Search,
  CircleHelp,
  ArrowRight,
} from "lucide-react";
import type { UserWorkspaceSummary } from "@strata/db";
import type { Action, Data, Task, Member, Note } from "@/lib/team";
import { WorkspaceSpotlightTour, HelpGuidesContent } from "./workspace-tour";
import { ProjectForm, TaskForm, NoteForm, InviteForm } from "./work-forms";
const groups = [
  ["Workspace", ["Home", "My tasks", "Inbox", "Calendar", "AI assistant"]],
  ["Team", ["Projects", "Team chat", "Meetings", "Documents"]],
  ["Insights", ["Overview", "Risks", "Approvals"]],
  ["Manage", ["Members", "Integrations", "Settings"]],
] as const;
const icons = [
  House,
  ListChecks,
  Inbox,
  CalendarDays,
  Sparkles,
  Layers,
  MessageSquare,
  Mic,
  FileText,
  ChartNoAxesCombined,
  TriangleAlert,
  CheckCheck,
  Users,
  Plug,
  Settings,
];
const views = groups.flatMap((g) => [...g[1]]) as string[];
type Dialog =
  | "Project"
  | "Task"
  | "Meetings"
  | "Documents"
  | "Invite"
  | "Workspace"
  | "Help"
  | "Search"
  | "Details"
  | "Discussion"
  | "Review"
  | "Read";
type Props = {
  me: { id: string; name: string };
  workspace: UserWorkspaceSummary;
  team: Member[];
  all: UserWorkspaceSummary[];
  initial: Data;
  initialTime: number;
  ai: boolean;
  push: boolean;
};
export function PersonalWorkspaceClient({
  me,
  workspace: w,
  team,
  all,
  initial,
  initialTime,
  ai,
  push,
}: Props) {
  const router = useRouter(),
    url = "/api/workspaces/" + w.id + "/board",
    admin = w.role !== "member";
  const [d, set] = useState(initial),
    [members, teamSet] = useState(team),
    [pid, project] = useState(d.projects[0]?.id || ""),
    [view, page] = useState("Home"),
    [tid, task] = useState(""),
    [modal, display] = useState<Dialog | null>(null),
    [nid, note] = useState(""),
    [network, online] = useState(true),
    [syncError, stalled] = useState(false),
    [feed, filterFeed] = useState("All"),
    [ready, setReady] = useState(false),
    [busy, wait] = useState(false),
    [error, fail] = useState(""),
    [notice, tell] = useState(""),
    [compact, compactSet] = useState(false),
    [menu, toggle] = useState(false),
    [query, ask] = useState(""),
    [sample, template] = useState(false),
    [guide, guideSet] = useState(true),
    [tourOpen, setTourOpen] = useState(false),
    [live, connected] = useState(false),
    [pending, refresh] = useState(false);

  const dialog = useRef<HTMLDialogElement>(null),
    last = useRef(0);
  const [switching, setSwitching] = useState(false);
  const [navigating, startNavigation] = React.useTransition();
  const [dropTarget, setDropTarget] = useState("");
  const [now, setNow] = useState(initialTime);
  useEffect(() => {
    setReady(true);
    const updateNetwork = () => {
      online(navigator.onLine);
      if (navigator.onLine) reload.current();
    };
    try {
      filterFeed(localStorage.getItem("feed-" + w.id + "-" + me.id) || "All");
    } catch {
      filterFeed("All");
    }
    online(navigator.onLine);
    window.addEventListener("online", updateNetwork);
    window.addEventListener("offline", updateNetwork);
    const update = () => setNow(Date.now());
    update();
    const timer = window.setInterval(update, 60000);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("online", updateNetwork);
      window.removeEventListener("offline", updateNetwork);
    };
  }, [w.id, me.id]);
  const today = new Intl.DateTimeFormat("sv-SE", {
    timeZone: w.timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  const current = d.projects.find((p) => p.id === pid) ?? d.projects[0],
    tasks = d.tasks.filter((t) => t.project === current?.id),
    selected = d.tasks.find((t) => t.id === tid),
    doc = d.notes.find((n) => n.id === nid),
    risk = d.risks.find((r) => r.id === nid);
  const open = d.tasks.filter((t) => t.status !== "Done"),
    openIds = new Set(open.map((t) => t.id)),
    mine = open.filter((t) => t.owner === me.id),
    blocked = open.filter((t) => t.status === "Blocked" || t.after.some((id) => openIds.has(id))),
    risks = d.risks.filter((r) => r.state === "Pending"),
    events = d.history,
    unread = Math.max(0, events.length - (d.read[me.id] || 0));
  const person = (id: string) =>
      id === "system" ? "Strata" : members.find((m) => m.id === id)?.name || "Unassigned",
    find = (id: string) => d.tasks.find((t) => t.id === id);
  function close() {
    display(null);
    fail("");
    toggle(false);
    template(false);
  }
  function go(v: string, p?: string) {
    if (p) project(p);
    page(v);
    tell("");
    close();
    ask("");
    location.hash = encodeURIComponent(v);
    window.scrollTo(0, 0);
  }
  function show(kind: Dialog, id = "") {
    fail("");
    toggle(false);
    if (["Documents", "Meetings", "Review", "Read"].includes(kind)) note(id);
    else task(id);
    display(kind);
  }
  const guideKey = "guide-" + me.id + "-" + w.id;
  function changeGuide(visible: boolean) {
    guideSet(visible);
    try {
      if (visible) localStorage.removeItem(guideKey);
      else localStorage.setItem(guideKey, "off");
    } catch {
      // Browser preferences may restrict storage. Keep the in-memory setting.
    }
  }
  function startTour() {
    try {
      localStorage.removeItem("strata-tour-step-" + me.id + "-" + w.id);
    } catch {
      // The tour can still run from its first step.
    }
    setTourOpen(true);
  }
  function openTask(t: Task) {
    project(t.project);
    show("Details", t.id);
  }
  function source(id: string) {
    const t = find(id),
      n = d.notes.find((n) => n.id === id),
      r = d.risks.find((r) => r.id === id),
      m = d.messages.find((m) => m.id === id);
    if (t) openTask(t);
    else if (n) {
      project(n.project);
      show("Read", id);
    } else if (r) {
      project(r.project);
      show("Review", id);
    } else if (m) {
      project(m.project);
      show("Discussion", m.task);
    } else go("Projects", id);
  }
  useEffect(() => {
    const hash = () => {
      const route = views.find((v) => encodeURIComponent(v) === location.hash.slice(1));
      page(route || "Home");
    };
    if (location.hash === "#welcome") {
      history.replaceState(history.state, "", location.pathname + location.search);
      setTourOpen(true);
    }
    hash();
    window.addEventListener("hashchange", hash);
    try {
      compactSet(localStorage.getItem("strata-compact") === "yes");
      guideSet(localStorage.getItem(guideKey) !== "off");
    } catch {
      guideSet(true);
    }
    const keys = (e: KeyboardEvent) => {
      if (document.querySelector("[data-workspace-tour],dialog.ix[open]")) return;
      if (e.key === "Escape" && document.querySelector(".desk aside[data-open=true]")) {
        toggle(false);
        document.querySelector<HTMLButtonElement>(".desk .compact")?.focus();
      }
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        ask("");
        show("Search");
      }
      if (e.key === "?" && !/INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement).tagName))
        show("Help");
    };
    window.addEventListener("keydown", keys);
    return () => {
      window.removeEventListener("hashchange", hash);
      window.removeEventListener("keydown", keys);
    };
  }, [w.id, guideKey]);
  useEffect(() => {
    if (modal) dialog.current?.showModal();
    else dialog.current?.close();
  }, [modal]);
  useEffect(() => {
    if (!notice) return;
    const handle = setTimeout(() => tell(""), 5000);
    return () => clearTimeout(handle);
  }, [notice]);
  const memberScope = JSON.stringify(members.map((m) => m.id).sort());
  const snapshot = useRef({ modal, busy, version: d.version }),
    reload = useRef<() => void>(() => {});
  useEffect(() => {
    snapshot.current = { modal, busy, version: d.version };
    if (pending && !modal && !busy) {
      refresh(false);
      reload.current();
    }
  }, [modal, busy, d.version, pending]);
  useEffect(() => {
    let stop = false,
      disconnect = () => {},
      loading = false,
      queued = false;
    async function poll() {
      if (document.hidden || stop) return;
      if (loading) {
        queued = true;
        return;
      }
      loading = true;
      try {
        const r = await fetch(url + "?since=" + snapshot.current.version, { cache: "no-store" });
        if (stop) return;
        if (r.status === 401 || r.status === 404) {
          location.replace("/app");
          return;
        }
        if (!r.ok) {
          stalled(true);
          return;
        }
        const res = await r.json();
        stalled(false);
        if (res.pointer) res.data = await download(url, res.pointer);
        if (stop) return;
        if (res.members.find((x: Member) => x.id === me.id)?.role !== w.role) {
          location.reload();
          return;
        }
        teamSet(res.members);
        if (res.data && res.data.version > snapshot.current.version) {
          if (snapshot.current.modal || snapshot.current.busy) refresh(true);
          else set((prev) => (prev.version < res.data.version ? res.data : prev));
        }
      } catch {
        connected(false);
        stalled(true);
      } finally {
        loading = false;
        if (queued) {
          queued = false;
          void poll();
        }
      }
    }
    if (push) disconnect = subscribe(url, w.id, poll, connected);
    const beat = () => {
      if (!document.hidden && !stop)
        void fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ kind: "heartbeat" }),
        }).catch(() => {});
    };
    beat();
    const pulse = setInterval(beat, 40000);
    const timer = setInterval(poll, 12000);
    window.addEventListener("focus", poll);
    reload.current = poll;
    return () => {
      stop = true;
      disconnect();
      clearInterval(timer);
      clearInterval(pulse);
      window.removeEventListener("focus", poll);
    };
  }, [url, w.id, push, me.id, w.role, memberScope]);
  const [undo, revert] = useState<{ task: Task; version: number }>();
  async function save(action: Action, previous?: Task) {
    if (busy) return;
    if (!navigator.onLine) {
      fail("Offline. Reconnect and try again.");
      return;
    }
    wait(true);
    fail("");
    tell("");
    try {
      const r = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, version: d.version }),
      });
      const res = await r.json();
      if (!r.ok) {
        if (r.status === 409) refresh(true);
        throw Error(res.error?.message || "Please sign in again.");
      }
      const data: Data = res.pointer ? await download(url, res.pointer) : res.data;
      set(data);
      revert(previous ? { task: previous, version: data.version } : undefined);
      teamSet(res.members);
      refresh(false);
      if (action.kind === "project") go("Projects", res.created);
      else if (action.kind === "message") {
        if (res.created) {
          show("Review", res.created);
        } else {
          show("Discussion", action.task);
          last.current++;
        }
      } else if (action.kind === "note") go(action.type, action.project);
      else if (action.kind === "review" && action.choice === "Revise") show("Review", action.id);
      else if (modal && snapshot.current.modal === modal) close();
      tell(action.kind === "seen" ? "Caught up" : data.history[0]?.text || "Saved");
    } catch (e) {
      fail((e as Error).message);
    } finally {
      wait(false);
    }
  }
  async function newWorkspace(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    wait(true);
    try {
      const name = new FormData(e.currentTarget).get("name");
      const r = await fetch("/api/workspaces", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name, timezone: w.timezone }),
      });
      const result = await r.json();
      if (!r.ok) throw Error(result.error.message);
      location.assign("/app/w/" + result.workspace.id);
    } catch (e) {
      fail((e as Error).message);
    } finally {
      wait(false);
    }
  }
  const rows = (
    list: Task[],
    fallback = "No work here yet. Add a task to give your team a next step.",
  ) =>
    list.length ? (
      list.map((t) => (
        <button key={t.id} className="line" onClick={() => openTask(t)}>
          <Initial name={person(t.owner)} />
          <span>
            <small>
              {t.key} · {person(t.owner)}
            </small>
            <b>{t.title}</b>
            <ChevronRight size={15} aria-hidden />
          </span>
          <span>
            {t.due || "No date"}
            <small>{t.status}</small>
          </span>
        </button>
      ))
    ) : (
      <Quiet scene="tasks">{fallback}</Quiet>
    );
  const projectPicker = current && (
    <label className="project-picker">
      Project
      <select value={current.id} onChange={(e) => project(e.target.value)}>
        {d.projects.map((p) => (
          <option key={p.id} value={p.id}>
            {p.title}
          </option>
        ))}
      </select>
    </label>
  );
  const actions = (
    <div className="actions" data-tour="quick-actions">
      <button className={current ? "" : "primary"} onClick={() => show("Project")}>
        <FolderPlus size={17} />
        Create project
      </button>
      {current && (
        <button className="primary" onClick={() => show("Task")}>
          <Plus size={16} /> Create task
        </button>
      )}
    </div>
  );
  const activity = (count: number, items = events) =>
    count && items.length ? (
      items.slice(0, count).map((e) => (
        <button key={e.id} className="line" onClick={() => source(e.target)}>
          <History size={18} />
          <span>
            <small>
              {events.indexOf(e) < unread && <strong className="unread-marker">Unread · </strong>}
              {person(e.actor)} ·{" "}
              {new Date(e.at).toLocaleDateString("sv-SE", { timeZone: w.timezone })}
            </small>
            {e.text}
          </span>
          <ArrowRight size={15} />
        </button>
      ))
    ) : (
      <Quiet scene="inbox">
        Updates will appear here when your team creates work or changes a date.
      </Quiet>
    );
  const listRisks = (items: Data["risks"]) =>
    items.length ? (
      items.map((r) => (
        <button className="line" key={r.id} onClick={() => source(r.id)}>
          <GitBranch size={20} />
          <span>
            <small>
              {r.state} · {r.changes.length} dates
            </small>
            {find(r.task)?.title} → {r.until}
          </span>
          <ArrowRight size={16} />
        </button>
      ))
    ) : (
      <Quiet scene="review">
        No schedule changes to review. Post a delay on a dated task in Team chat to see what it
        affects.
      </Quiet>
    );
  const notes = (list: Note[]) =>
    list.length ? (
      list.map((n) => (
        <button key={n.id} className="line" onClick={() => source(n.id)}>
          {n.type === "Meetings" ? <CalendarClock size={20} /> : <FileText size={20} />}
          <span>
            <small>{n.due || d.projects.find((p) => p.id === n.project)?.title}</small>
            {n.title}
            <small className="note-blurb">{n.body.slice(0, 120)}</small>
          </span>
          <ArrowRight size={16} />
        </button>
      ))
    ) : (
      <Quiet scene={view === "Meetings" ? "meeting" : "document"}>
        Save notes in Meetings or Documents so your team can find them here.
      </Quiet>
    );
  const sorted = (list: Task[]) =>
    list.slice().sort((a, b) => (a.due || "z").localeCompare(b.due || "z"));
  const milestones = [
    {
      label: "Create a project",
      complete: !!d.projects.length,
      open: () => (current ? go("Projects") : show("Project")),
    },
    {
      label: "Add a task",
      complete: !!d.tasks.length,
      open: () => (current ? show("Task") : show("Project")),
    },
    {
      label: "Post an update",
      complete: !!d.messages.length,
      open: () => (current ? go("Team chat") : show("Project")),
    },
  ];
  const completed = milestones.filter((item) => item.complete).length;
  const sampleProject = () => {
    template(true);
    show("Project");
  };
  const checklist = current ? (
    <div className="setup launch-guide">
      <div className="guide-title">
        <small>Getting started · {completed} of 3</small>
        <button onClick={() => changeGuide(false)}>Dismiss</button>
      </div>
      {completed < 3 && (
        <div className="milestones">
          {milestones.map((m, i) => (
            <button key={m.label} onClick={m.open} data-complete={m.complete}>
              <b>{m.complete ? "✓" : i + 1}</b>
              {m.label}
            </button>
          ))}
        </div>
      )}
      <div className="actions">
        <button onClick={startTour}>Take a tour</button>
        {admin && <button onClick={() => show("Invite")}>Invite your team</button>}
        <button onClick={sampleProject}>Try a sample</button>
        {ai && <button onClick={() => show("Project")}>Plan with AI</button>}
      </div>
    </div>
  ) : (
    <div className="launch-guide">
      <small>Getting started</small>
      <h2>Start your first project.</h2>
      <p>Connect tasks, share updates and see which deadlines move when a handoff slips.</p>
      <div className="daily-links">
        <button className="primary" onClick={() => show("Project")}>
          Create your first project <Plus size={16} />
        </button>
        <button onClick={startTour}>Take a tour</button>
        {guide && <button onClick={() => changeGuide(false)}>Dismiss</button>}
      </div>
    </div>
  );
  const starters = (
    <div className="daily-starters">
      <button onClick={sampleProject} aria-label="Try a sample">
        <Layers />
        <b>Try a sample</b>
        <span>Explore a launch plan with linked tasks and editable dates.</span>
        <ArrowRight />
      </button>
      {ai && (
        <button onClick={() => show("Project")} aria-label="Plan with AI">
          <Sparkles />
          <b>Plan with AI</b>
          <span>Turn a brief into a draft you can review before saving.</span>
          <ArrowRight />
        </button>
      )}
      {admin && (
        <button onClick={() => show("Invite")} aria-label="Invite your team">
          <Users />
          <b>Invite your team</b>
          <span>Bring colleagues into this workspace and choose their roles.</span>
          <ArrowRight />
        </button>
      )}
    </div>
  );
  const noProject = (
    <div className="setup">
      <h2>Create a project to start.</h2>
      <p>Choose a shared space for tasks, chat and notes.</p>
      <button onClick={() => show("Project")}>Create project</button>
    </div>
  );
  const statusList = ["To do", "Doing", "Blocked", "Done"];
  const discussions = (filter: string) => (
    <>
      {d.messages
        .filter((m) => m.project === current?.id && (!filter || m.task === filter))
        .map((m) => (
          <div className="chat-entry" key={m.id}>
            <Initial name={person(m.actor)} />
            <small>
              {person(m.actor)} · {find(m.task)?.title || "Project"} ·{" "}
              {new Date(m.at).toLocaleString("sv-SE", { timeZone: w.timezone })}
            </small>
            <p>{m.body}</p>
            {listRisksIfAny(m.id)}
          </div>
        ))}
    </>
  );
  function listRisksIfAny(id: string) {
    const items = d.risks.filter((r) => r.messageId === id);
    return items.length ? listRisks(items) : null;
  }
  function assistant() {
    const questions = [
      "Plan my project",
      "What should I work on today?",
      "Summarize my meetings",
      "What is blocking my project?",
      "What changed this week?",
      "Find duplicate work",
      "Explain this deadline change",
    ];
    const q = query.toLowerCase().trim();
    return (
      <div className="assistant">
        {modal !== "Search" && !query && <District scene="plan" seed={w.id} />}
        <p>
          {modal === "Search"
            ? "Search projects, tasks, messages and notes."
            : "These shortcuts use workspace records and schedule rules. You can use these without sending anything to an AI service."}
        </p>
        <input
          aria-label="Search workspace"
          placeholder="Search this workspace…"
          value={query}
          onChange={(e) => ask(e.target.value)}
        />
        {modal !== "Search" && (
          <div className="actions">
            {questions.map((x, i) => (
              <button
                key={x}
                aria-pressed={x === query}
                onClick={() => (i === 0 ? show("Project") : ask(x))}
              >
                {x}
              </button>
            ))}
          </div>
        )}
        {ai && q && modal !== "Search" && <AskGemini question={query} source={source} url={url} />}
        {query === questions[6] && d.risks[0] && (
          <p>
            {d.risks[0].body} The schedule follows linked tasks in order, skipping weekends.{" "}
            {d.risks[0].changes
              .map((c) => find(c.id)?.title + " moves from " + c.from + " to " + c.to)
              .join(". ")}
            . Open a change below to check the message and decision.
          </p>
        )}
        {query === questions[2] &&
          d.notes
            .filter((n) => n.type === "Meetings")
            .slice(0, 5)
            .map((n) => (
              <p key={n.id}>
                <b>{n.title}</b> ·{" "}
                {n.body
                  .split(/\n/)
                  .filter((t) => /agreed|decision|will|action|decided/i.test(t))
                  .slice(0, 3)
                  .join(" ") ||
                  n.body.slice(0, 160) ||
                  "No transcript yet."}
              </p>
            ))}
        {q &&
          (query === questions[1] ? (
            rows(sorted(mine))
          ) : query === questions[2] ? (
            notes(d.notes.filter((n) => n.type === "Meetings"))
          ) : query === questions[3] ? (
            rows(blocked, "No blocked tasks found.")
          ) : query === questions[4] ? (
            activity(events.filter((e) => Date.now() - Date.parse(e.at) < 604800000).length)
          ) : query === questions[5] ? (
            <Similar tasks={open} open={openTask} />
          ) : query === questions[6] ? (
            listRisks(d.risks)
          ) : (
            <FindWork
              members={members}
              q={q}
              d={d}
              source={source}
              owner={w.role === "owner"}
              url={url}
            />
          ))}
      </div>
    );
  }
  const scope = ["Integrations", "Team chat", "Meetings", "Documents", "Projects"].includes(view);
  const helpful = view === "Meetings" || view === "Documents";
  const future = d.notes
    .filter((n) => n.type === "Meetings" && n.due >= today)
    .sort((a, b) => a.due.localeCompare(b.due));
  const ViewIcon = icons[views.indexOf(view)] ?? House;
  const metrics: Record<string, string> = {
    "My tasks": mine.length + " open",
    Inbox: unread + " unread",
    Calendar: open.filter((t) => t.due).length + " open with deadlines",
    Projects: d.projects.length + " total",
    "Team chat": d.messages.filter((m) => m.project === current?.id).length + " updates",
    Meetings:
      d.notes.filter((n) => n.project === current?.id && n.type === "Meetings").length +
      " meetings",
    Documents:
      d.notes.filter((n) => n.project === current?.id && n.type === "Documents").length +
      " documents",
    Overview: open.length + " open · " + blocked.length + " blocked",
    Risks: blocked.length + " waiting",
    Approvals: risks.length + " pending",
    Members: members.length + " members",
    Settings: w.role,
    Integrations: live ? "Live updates" : "Periodic refresh",
    "AI assistant": ai ? "AI configured" : "Local shortcuts",
  };
  useEffect(() => {
    if (!menu) return;
    const rail = document.querySelector<HTMLElement>(".desk>aside"),
      toggleButton = document.querySelector<HTMLButtonElement>(".desk .compact");
    const items = rail?.querySelectorAll<HTMLButtonElement>("button");
    if (!items?.length) return;
    const first = items[0]!,
      last = items[items.length - 1]!;
    first.focus();
    const loop = (e: KeyboardEvent) => {
      if (e.key !== "Tab" || !toggleButton?.offsetWidth) return;
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        toggleButton.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        toggleButton.focus();
      } else if (document.activeElement === toggleButton) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
      }
    };
    document.addEventListener("keydown", loop);
    return () => document.removeEventListener("keydown", loop);
  }, [menu]);
  let index = 0;
  return (
    <div className="desk" data-signed-in="" data-compact={compact}>
      <header>
        <Link href="/" aria-label="Strata home">
          <StrataWordmark size={22} />
        </Link>
        <button
          className="compact"
          data-tour="menu"
          onClick={() => toggle(!menu)}
          disabled={!ready}
          aria-label="Workspace menu"
          aria-expanded={menu}
        >
          <Menu size={18} />
        </button>
        <button
          className="rail-switch"
          aria-label={compact ? "Expand navigation" : "Collapse navigation"}
          title={compact ? "Expand navigation" : "Collapse navigation"}
          onClick={() => {
            compactSet(!compact);
            try {
              localStorage.setItem("strata-compact", compact ? "no" : "yes");
            } catch {
              /* Storage unavailable */
            }
          }}
        >
          <PanelLeft size={18} />
        </button>
        <select
          disabled={!ready || switching || navigating}
          aria-label="Switch workspace"
          data-tour="workspace-switcher"
          value={w.id}
          onChange={(e) => {
            if (e.target.value === "+") show("Workspace");
            else {
              const id = e.target.value;
              setSwitching(true);
              void fetch("/api/workspaces", {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ id }),
              })
                .then((r) => {
                  if (!r.ok) throw Error();
                  startNavigation(() => router.push("/app/w/" + id));
                })
                .catch(() => fail("Couldn’t switch workspaces. Refresh and try again."))
                .finally(() => setSwitching(false));
            }
          }}
        >
          {all.map((o) => (
            <option key={o.id} value={o.id}>
              {o.name}
            </option>
          ))}
          <option value="+">+ Create another workspace</option>
        </select>
        <StrataIntelligence
          key={w.id + ":" + me.id}
          workspace={w.id}
          data={d}
          members={members}
          initialProject={current?.id ?? ""}
          view={view}
          me={me.id}
          ai={ai}
          openRecord={source}
          refresh={() => reload.current()}
          start={() => show("Project")}
        />
        <button
          data-tour="global-search"
          onClick={() => {
            ask("");
            show("Search");
          }}
          aria-label="Find in workspace"
        >
          <Search size={16} />
          <span>Search · Ctrl K</span>
        </button>
        <button data-tour="help-trigger" onClick={() => show("Help")} aria-label="Help">
          <CircleHelp size={17} />
        </button>
        <button
          onClick={async () => {
            try {
              const response = await fetch("/api/auth/logout", { method: "POST" });
              if (!response.ok) throw new Error();
              location.replace("/signin");
            } catch {
              fail("Couldn’t sign out. Check your connection and try again.");
            }
          }}
        >
          Sign out
        </button>
      </header>
      <button
        className="rail-shade"
        hidden={!menu}
        tabIndex={-1}
        aria-label="Close navigation"
        onClick={() => toggle(false)}
      />
      <aside data-open={menu} data-tour="sidebar-nav">
        {groups.map(([g, links]) => (
          <nav key={g} aria-label={g}>
            <small>{g}</small>
            {links.map((v) => {
              const Icon = icons[index++]!;
              return (
                <button
                  key={v}
                  title={v}
                  data-tour={v === "Approvals" ? "nav-approvals" : undefined}
                  aria-current={v === view ? "page" : undefined}
                  onClick={() => go(v)}
                >
                  <Icon size={18} />
                  <span>{v}</span>
                  {v === "Inbox" && unread > 0 && <b>{unread}</b>}
                  {v === "Approvals" && risks.length > 0 && <b>{risks.length}</b>}
                </button>
              );
            })}
          </nav>
        ))}
        {d.projects.length > 0 && (
          <nav aria-label="Project shortcuts">
            <small>Projects</small>
            {d.projects.slice(0, 4).map((p) => (
              <button key={p.id} title={p.title} onClick={() => go("Projects", p.id)}>
                <Initial name={p.title} />
                <span>{p.title}</span>
              </button>
            ))}
          </nav>
        )}
        <button
          className="profile-link"
          aria-label="Account settings"
          title={me.name}
          onClick={() => go("Settings")}
        >
          <Initial name={me.name} />
          <span>
            {me.name}
            <small>{w.role}</small>
          </span>
          <Settings size={16} />
        </button>
      </aside>
      <main id="main-content" data-today={view === "Home"}>
        <div className="topline">
          <div>
            <small>
              {w.name} /{" "}
              {view === "Home"
                ? new Intl.DateTimeFormat("en-US", {
                    weekday: "long",
                    month: "long",
                    day: "numeric",
                    timeZone: w.timezone,
                  }).format(now)
                : view}
            </small>
            <h1>
              {view === "Home" ? (
                <>
                  Today<span className="daily-welcome">Welcome, {me.name.split(" ")[0]}.</span>
                </>
              ) : (
                <>
                  <ViewIcon size={25} aria-hidden />
                  {view}
                  <span className="view-stat" aria-live="polite">
                    {metrics[view]}
                  </span>
                </>
              )}
            </h1>
          </div>
          <div className="head-tools">
            {actions}
            {current && (
              <Options
                label="Quick actions"
                items={[
                  ["New meeting", Mic, () => show("Meetings")],
                  ["New document", FileText, () => show("Documents")],
                  ["Review proposals", CheckCheck, () => go("Approvals")],
                  ["Project discussion", MessageSquare, () => go("Team chat")],
                ]}
              />
            )}
          </div>
        </div>
        {!network || syncError ? (
          <p role="alert">
            {network
              ? "Refresh failed. Your last loaded copy is visible."
              : "Offline. Reconnect before saving."}{" "}
            <button onClick={() => reload.current()}>Retry refresh</button>
          </p>
        ) : (
          <small className="sync-indicator" data-live={live}>
            {live ? "Live updates" : "Periodic refresh"}
          </small>
        )}
        {!modal && error && <p role="alert">{error}</p>}
        {!modal && (switching || navigating || busy || notice) && (
          <div
            className="workspace-feedback"
            role="status"
            key={switching || navigating ? "switch" : busy ? "save" : notice}
          >
            {switching || navigating || busy ? (
              <span className="working-label">
                {switching || navigating ? "Opening workspace…" : "Saving…"}
              </span>
            ) : (
              <>
                <span aria-hidden="true">✓</span>
                {notice}
              </>
            )}
          </div>
        )}
        <div className="desk-page" data-view={view} key={view}>
          {view === "Home" && (
            <TodayHome
              d={d}
              me={me.id}
              today={today}
              person={person}
              source={source}
              go={go}
              activity={activity(4)}
              unread={unread}
              guide={guide || !current ? checklist : null}
              starters={guide ? starters : null}
              extras={
                <>
                  {future.length > 0 && (
                    <section>
                      <h2>
                        <CalendarDays size={18} />
                        Upcoming meetings
                      </h2>
                      {notes(future.slice(0, 4))}
                    </section>
                  )}
                  {d.notes.some((n) => n.type === "Documents") && (
                    <section>
                      <h2>
                        <FileText size={18} />
                        Recent documents
                      </h2>
                      {notes(d.notes.filter((n) => n.type === "Documents").slice(0, 4))}
                    </section>
                  )}
                </>
              }
            />
          )}
          {view === "Overview" && (
            <section>
              <h2>Project progress</h2>
              {!current && <p>Start a project to track completed tasks here.</p>}
              {d.projects.map((p) => {
                const list = d.tasks.filter((t) => t.project === p.id),
                  done = list.filter((t) => t.status === "Done").length;
                return (
                  <button key={p.id} className="line" onClick={() => go("Projects", p.id)}>
                    {p.title}
                    <span>
                      {done} of {list.length} done{" "}
                      <progress
                        aria-label={p.title + " completion"}
                        value={done}
                        max={list.length || 1}
                      />
                    </span>
                  </button>
                );
              })}
            </section>
          )}
          {view === "Overview" && (
            <>
              <Intelligence data={d} today={today} person={person} source={source} />
              <Pulse
                data={d}
                person={person}
                source={source}
                url={url}
                admin={w.role === "owner"}
                ai={ai}
              />
            </>
          )}
          {view === "Overview" && (
            <section>
              <h2>Blockers</h2>
              {rows(blocked, "No blocked tasks.")}
              {listRisks(risks)}
            </section>
          )}
          {view === "My tasks" &&
            rows(
              sorted(d.tasks.filter((t) => t.owner === me.id)),
              "Assign yourself a task to see it here, across all your projects.",
            )}
          {view === "Inbox" && (
            <>
              <MailSettings key={w.id} id={w.id} />
              <p>Your team’s changes, newest first.</p>
              {!!unread && <button onClick={() => save({ kind: "seen" })}>Mark all read</button>}
              <label>
                Inbox view on this device
                <select
                  value={feed}
                  onChange={(e) => {
                    filterFeed(e.target.value);
                    try {
                      localStorage.setItem("feed-" + w.id + "-" + me.id, e.target.value);
                    } catch {
                      tell("Inbox view saved for this session only.");
                    }
                  }}
                >
                  {["All", "Assigned to me", "Decisions", "Unread"].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
              {activity(
                events.length,
                feed === "Unread"
                  ? events.slice(0, unread)
                  : feed === "Decisions"
                    ? events.filter((e) => d.risks.some((r) => r.id === e.target))
                    : feed === "Assigned to me"
                      ? events.filter((e) => mine.some((t) => t.id === e.target))
                      : events,
              )}
            </>
          )}
          {view === "Calendar" && (
            <>
              <h2>
                <CalendarClock size={19} />
                Task deadlines
              </h2>
              {rows(
                sorted(open.filter((t) => t.due)),
                "No deadlines yet. Open a task and choose a due date.",
              )}
              <h2>Upcoming meetings</h2>
              {notes(future)}
            </>
          )}
          {view === "AI assistant" && assistant()}
          {scope && (current ? projectPicker : noProject)}
          {view === "Projects" && current && (
            <>
              <div className="directory" aria-label="Project directory">
                {d.projects.map((p) => {
                  const records = d.tasks.filter((t) => t.project === p.id),
                    done = records.filter((t) => t.status === "Done").length;
                  const owners = [...new Set(records.map((t) => t.owner).filter(Boolean))];
                  const count = risks.filter((r) => r.project === p.id).length;
                  return (
                    <button
                      key={p.id}
                      aria-pressed={current.id === p.id}
                      onClick={() => project(p.id)}
                    >
                      <District seed={p.id} />
                      <span>
                        <strong>{p.title}</strong>
                        <small>
                          {p.due ? "Target · " + p.due : "No target date"}
                          {count ? " · " + count + " pending" : ""}
                        </small>
                      </span>
                      <span className="owners">
                        {owners.slice(0, 3).map((id) => (
                          <Initial key={id} name={person(id)} />
                        ))}
                        {done}/{records.length} done
                      </span>
                      {!!records.length && (
                        <progress
                          aria-label={p.title + " completion"}
                          value={done}
                          max={records.length}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
              <h2>{current.title}</h2>
              <p>{current.body}</p>
              {current.due && <small>Target · {current.due}</small>}
              <ImpactLab
                key={current.id + current.due + current.title}
                p={current}
                tasks={tasks}
                admin={admin}
                save={save}
                busy={busy}
              />
              <div className="actions">
                <button onClick={() => go("Team chat")}>Discuss project</button>
                <button onClick={() => go("Documents")}>Project notes</button>
              </div>
              {tasks.length > 0 && (
                <DependencyGraph
                  key={current.id}
                  tasks={tasks}
                  link={(t, from) => save({ ...t, kind: "task", after: [...t.after, from] }, t)}
                  open={openTask}
                  edit={(t) => show("Task", t.id)}
                />
              )}
              {undo && undo.version === d.version && undo.task.project === current.id && (
                <button disabled={busy} onClick={() => save({ ...undo.task, kind: "task" })}>
                  Undo change to {undo.task.key}
                </button>
              )}
              {tasks.length ? (
                <div className="board">
                  {statusList.map((status) => (
                    <section
                      key={status}
                      data-drop={dropTarget === status}
                      onDragOver={(e) => {
                        if (busy || !e.dataTransfer.types.includes("application/x-strata-card"))
                          return;
                        e.preventDefault();
                        setDropTarget(status);
                      }}
                      onDragLeave={(e) => {
                        if (
                          !(e.relatedTarget instanceof Node) ||
                          !e.currentTarget.contains(e.relatedTarget)
                        )
                          setDropTarget("");
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        setDropTarget("");
                        const t = tasks.find(
                          (t) => t.id === e.dataTransfer.getData("application/x-strata-card"),
                        );
                        if (t && t.status !== status)
                          void save({ ...t, kind: "task", status: status as Task["status"] }, t);
                      }}
                    >
                      <small>
                        {status}
                        <span className="lane-count" aria-hidden="true">
                          {tasks.filter((t) => t.status === status).length}
                        </span>
                      </small>
                      {tasks
                        .filter((t) => t.status === status)
                        .map((t) => (
                          <button
                            draggable={!busy}
                            onDragEnd={() => setDropTarget("")}
                            onDragStart={(e) =>
                              e.dataTransfer.setData("application/x-strata-card", t.id)
                            }
                            onClick={() => openTask(t)}
                            key={t.id}
                          >
                            <small>
                              {t.key} · {t.priority}
                            </small>
                            <b>{t.title}</b>
                            {t.after.length > 0 && (
                              <small>
                                <GitBranch size={14} /> {t.after.length} dependencies
                              </small>
                            )}
                            {t.parent && <p>Part of {find(t.parent)?.title}</p>}
                            <p>
                              <Initial name={person(t.owner)} /> {person(t.owner)} ·{" "}
                              {t.due || "No date"}
                            </p>
                          </button>
                        ))}
                    </section>
                  ))}
                </div>
              ) : (
                <p>
                  Create a task to start the board. Select any task to assign it or link work that
                  must finish first.
                </p>
              )}
              <details>
                <summary>Project timeline</summary>
                <Timeline tasks={tasks} today={today} target={current.due} open={openTask} />
                {rows(sorted(tasks))}
              </details>
            </>
          )}
          {view === "Team chat" && current && (
            <>
              <h2>{current.title}</h2>
              <p>Discuss this project or link a task to report a delay.</p>
              <button className="primary" onClick={() => show("Discussion")}>
                Post update
              </button>
              {discussions("")}
            </>
          )}
          {helpful && current && (
            <>
              <p>
                {view === "Meetings"
                  ? "Keep meeting notes and turn reviewed actions into tasks."
                  : "Write a project brief or capture a decision for the team."}
              </p>
              <button className="primary" onClick={() => show(view)}>
                <Plus size={16} />
                New {view === "Meetings" ? "meeting" : "document"}
              </button>
              {notes(d.notes.filter((n) => n.project === current.id && n.type === view))}
            </>
          )}
          {view === "Risks" && (
            <>
              <h2>Waiting on other work</h2>
              {rows(blocked, "No blocked tasks. Link tasks in the editor to track delays.")}
              <h2>Deadlines at risk</h2>
              {listRisks(risks)}
            </>
          )}
          {view === "Approvals" && (
            <>
              <h2>
                <GitBranch size={18} />
                Suggested changes
              </h2>
              {listRisks(risks)}
              <h2>
                <History size={18} />
                Change history
              </h2>
              {d.risks.some((r) => r.state !== "Pending") ? (
                listRisks(d.risks.filter((r) => r.state !== "Pending"))
              ) : (
                <p>Reviewed and replaced suggestions will appear here.</p>
              )}
              {admin && <RunHistory id={w.id} members={members} />}
            </>
          )}
          {view === "Members" && (
            <>
              {admin && (
                <button className="primary" onClick={() => show("Invite")}>
                  Invite teammate
                </button>
              )}
              {w.role === "owner" && <TeamAccess key={String(modal)} id={w.id} members={members} />}
              {members.map((m) => (
                <div key={m.id} className="line">
                  <span>
                    <Initial name={m.name} /> {m.name}
                  </span>
                  <small>
                    {m.active ? "Active recently · " : ""}
                    {m.role}
                  </small>
                </div>
              ))}
            </>
          )}
          {view === "Integrations" && (
            <>
              <h2>
                <Plug size={19} />
                Workspace services
              </h2>
              <p>
                <Sparkles size={18} /> AI assistant ·{" "}
                {ai ? "Ready for drafting plans and answering questions" : "Not set up yet"}
              </p>
              <p>
                <History size={18} /> Live updates ·{" "}
                {live
                  ? "Connected — changes appear automatically"
                  : "Refreshes periodically while this page is open"}
              </p>
              {current && (
                <Connections
                  key={current.id}
                  project={current.id}
                  save={save}
                  busy={busy}
                  notes={d.notes}
                  owner={w.role === "owner"}
                  repo={current.repo}
                />
              )}
            </>
          )}
          {view === "Settings" && (
            <>
              <h2>{w.name}</h2>
              <p>
                {me.name} · {w.role} · {w.timezone}
              </p>
              <div className="actions">
                <button onClick={() => show("Workspace")}>Create another workspace</button>
                <button
                  onClick={() => {
                    changeGuide(true);
                    go("Home");
                  }}
                >
                  Show getting started
                </button>
                <button onClick={() => go("Members")}>Members</button>
                <Link href="/privacy">Privacy</Link>
                <Link href="/terms">Terms</Link>
              </div>
              <Controls key={w.id} data={d} url={url} owner={w.role === "owner"} />
            </>
          )}
        </div>
      </main>
      <dialog
        data-kind={modal}
        ref={dialog}
        onCancel={close}
        aria-label={modal || "Workspace"}
        data-lenis-prevent
      >
        <button className="dismiss" aria-label="Close" onClick={close}>
          <X size={16} />
        </button>
        {error && <p role="alert">{error}</p>}
        {pending && <p>There are newer changes. Close this window to load them before saving.</p>}
        <fieldset disabled={busy} aria-busy={busy} key={modal}>
          {modal === "Project" && <ProjectForm save={save} ai={ai} url={url} sample={sample} />}
          {modal === "Task" && current && (
            <TaskForm
              url={url}
              save={save}
              task={selected}
              data={d}
              project={current.id}
              members={members}
              self={me.id}
            />
          )}
          {modal === "Invite" && <InviteForm id={w.id} />}
          {(modal === "Meetings" || modal === "Documents") && current && (
            <NoteForm
              audioWorkspace={ai ? w.id : undefined}
              save={save}
              type={modal}
              note={doc}
              project={current.id}
            />
          )}
          {modal === "Read" && doc && (
            <>
              <h2>{doc.title}</h2>
              <p className="reading">{doc.body || "No notes yet."}</p>
              {doc.versions.length > 0 && (
                <details>
                  <summary>Earlier versions</summary>
                  {doc.versions.map((body, i) => (
                    <div key={i}>
                      <p>{body}</p>
                      <button
                        onClick={() =>
                          save({
                            kind: "note",
                            id: doc.id,
                            project: doc.project,
                            title: doc.title,
                            type: doc.type,
                            due: doc.due,
                            body,
                          })
                        }
                      >
                        Restore this version
                      </button>
                    </div>
                  ))}
                </details>
              )}
              <button onClick={() => show(doc.type, doc.id)}>
                Edit {doc.type === "Meetings" ? "meeting" : "document"}
              </button>
              {d.tasks
                .filter((t) => t.source === doc.id)
                .map((t) => (
                  <button className="line" key={t.id} onClick={() => openTask(t)}>
                    {t.title}
                  </button>
                ))}
            </>
          )}
          {modal === "Details" && selected && (
            <>
              <small>
                {selected.key} · {selected.status}
              </small>
              <h2>{selected.title}</h2>
              <p>
                {person(selected.owner)} · {selected.due || "No deadline"} · {selected.priority}{" "}
                priority
              </p>
              <p>{selected.body}</p>
              {selected.source && (
                <button onClick={() => source(selected.source!)}>Open source notes</button>
              )}
              <div className="actions">
                <button className="primary" onClick={() => show("Task", selected.id)}>
                  Edit task
                </button>
                <button
                  onClick={() =>
                    save({
                      ...selected,
                      kind: "task",
                      status: selected.status === "Done" ? "To do" : "Done",
                    })
                  }
                >
                  {selected.status === "Done" ? "Reopen" : "Mark done"}
                </button>
                <button onClick={() => show("Discussion", selected.id)}>
                  Comment or report delay
                </button>
              </div>
              {selected.after.length > 0 && (
                <>
                  <h2>Waiting for</h2>
                  {rows(d.tasks.filter((t) => selected.after.includes(t.id)))}
                </>
              )}
              {d.tasks.some((t) => t.after.includes(selected.id)) && (
                <>
                  <h2>Dependent tasks</h2>
                  {rows(d.tasks.filter((t) => t.after.includes(selected.id)))}
                </>
              )}
              {d.tasks.some((t) => t.parent === selected.id) && (
                <>
                  <h2>Subtasks</h2>
                  {rows(d.tasks.filter((t) => t.parent === selected.id))}
                </>
              )}
              {d.notes
                .filter(
                  (n) =>
                    n.project === selected.project &&
                    n.ref?.startsWith("github:") &&
                    n.body.match(/\bSTR-\d+\b/gi)?.some((k) => k.toUpperCase() === selected.key),
                )
                .map((n) => (
                  <button className="line" key={n.id} onClick={() => source(n.id)}>
                    {n.title} ↗
                  </button>
                ))}
              {discussions(selected.id)}
            </>
          )}
          {modal === "Discussion" && current && (
            <>
              <form
                key={last.current}
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  save({
                    kind: "message",
                    project: current.id,
                    task: tid,
                    body: String(f.get("body")),
                    until: String(f.get("until") || ""),
                  });
                }}
              >
                <h2>Post an update</h2>
                <label>
                  Related task
                  <select value={tid} onChange={(e) => task(e.target.value)}>
                    <option value="">Whole project</option>
                    {tasks.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.title}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Message
                  <textarea
                    required
                    name="body"
                    placeholder={
                      selected
                        ? "Share progress or report a delay…"
                        : "Mention a task key, e.g. STR-1 is delayed by two days."
                    }
                  />
                </label>
                {selected && (
                  <>
                    {selected.due ? (
                      <>
                        <label>
                          New expected date (optional)
                          <input type="date" name="until" />
                        </label>
                        <p>
                          Currently due {selected.due}. Try “Delayed by two working days” to suggest
                          new dates. No date changes until an owner or admin approves.
                        </p>
                      </>
                    ) : (
                      <p>Set a due date on this task before reporting a delay.</p>
                    )}
                  </>
                )}
                <button className="primary">Post update</button>
              </form>
              {discussions(tid)}
            </>
          )}
          {modal === "Review" && risk && (
            <>
              <small>
                {risk.state} · {d.projects.find((p) => p.id === risk.project)?.title}
              </small>
              <h2>What will be affected?</h2>
              <strong>
                {risk.changes.length} date {risk.changes.length === 1 ? "change" : "changes"} ·{" "}
                {risk.state}
              </strong>
              {pending && (
                <p role="alert">
                  This review may be out of date. Close it to refresh before deciding.
                </p>
              )}
              <blockquote className="quote">
                <MessageSquare size={18} />
                {person(d.messages.find((m) => m.id === risk.messageId)?.actor || "")} reported “
                {risk.body}”
              </blockquote>
              <ChangeMap
                key={"path-" + risk.id}
                nodes={risk.changes.map((change) => {
                  const task = find(change.id);
                  return {
                    ...change,
                    name: task?.title ?? change.id,
                    owner: person(task?.owner ?? ""),
                    after: task?.after ?? [],
                  };
                })}
              />
              <p>
                {find(risk.task)?.title} is expected on {risk.until}.{" "}
                {risk.changes.length === 2
                  ? "One other task depends on this change."
                  : risk.changes.length - 1 + " other tasks depend on this change."}{" "}
                {risk.reviewer ? "Reviewed by " + person(risk.reviewer) : ""}
              </p>
              {risk.recovery && <p>{risk.recovery.reason}</p>}
              {risk.state === "Pending" && !pending && (
                <Planner
                  key={risk.id}
                  tasks={d.tasks}
                  risk={risk}
                  members={members}
                  admin={admin}
                  save={save}
                  ai={ai}
                  url={url}
                  source={source}
                />
              )}
              {risk.changes.map((c) => (
                <div className="date-change" key={c.id}>
                  <b>{find(c.id)?.title || "Task no longer available"}</b>
                  <span>
                    Original deadline <strong>{c.from || "No date"}</strong>
                  </span>
                  <span>
                    Suggested deadline <strong>{c.to || "No date"}</strong>
                  </span>
                </div>
              ))}
              {d.messages.some((m) => m.id === risk.messageId && m.project === risk.project) ? (
                <button className="record-source" onClick={() => source(risk.messageId)}>
                  Open source discussion
                </button>
              ) : (
                <p>Source discussion unavailable.</p>
              )}
              {risk.decisions?.length && (
                <details>
                  <summary>Decision history · {risk.decisions.length} steps</summary>
                  {risk.decisions.map((step, i) => (
                    <div className="chat-entry" key={i}>
                      <small>
                        {person(step.actor)} · {step.at.slice(0, 16).replace("T", " ")} UTC
                      </small>
                      <p>
                        {step.choice} · {step.changes.map((c) => c.title + " → " + c.to).join(", ")}
                      </p>
                    </div>
                  ))}
                  <button
                    onClick={() => {
                      const href = URL.createObjectURL(
                        new Blob(
                          [
                            JSON.stringify(
                              {
                                workspace: w.name,
                                project: risk.project,
                                source: risk.messageId,
                                reason: risk.body,
                                recovery: risk.recovery,
                                decisions: risk.decisions,
                              },
                              null,
                              2,
                            ),
                          ],
                          { type: "application/json" },
                        ),
                      );
                      const anchor = document.createElement("a");
                      anchor.href = href;
                      anchor.download = "strata-decision-" + risk.id + ".json";
                      anchor.click();
                      setTimeout(() => URL.revokeObjectURL(href), 1000);
                    }}
                  >
                    Download decision record
                  </button>
                </details>
              )}
              {risk.state === "Pending" &&
                !pending &&
                (admin ? (
                  <>
                    <p>
                      Approval changes only the dates shown above and records your decision in
                      Change history.
                    </p>
                    <div className="actions">
                      <button
                        className="primary"
                        onClick={() => save({ kind: "review", id: risk.id, choice: "Approve" })}
                      >
                        Approve dates
                      </button>
                      <button
                        onClick={() => save({ kind: "review", id: risk.id, choice: "Reject" })}
                      >
                        Reject
                      </button>
                    </div>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        save({
                          kind: "review",
                          id: risk.id,
                          choice: "Revise",
                          until: String(new FormData(e.currentTarget).get("until")),
                        });
                      }}
                    >
                      <label>
                        Suggest a different date
                        <input name="until" type="date" required defaultValue={risk.until} />
                      </label>
                      <button>Recalculate for review</button>
                    </form>
                  </>
                ) : (
                  <p>View only. An owner or admin must decide on this change.</p>
                ))}
            </>
          )}
          {modal === "Workspace" && (
            <form onSubmit={newWorkspace}>
              <h2>New workspace</h2>
              <p>Start a separate space with its own team and projects.</p>
              <label>
                Workspace name
                <input name="name" required minLength={2} maxLength={80} />
              </label>
              <button className="primary">Create workspace</button>
            </form>
          )}
          {modal === "Search" && assistant()}
          {modal === "Help" && (
            <HelpGuidesContent
              onStartTour={() => {
                close();
                startTour();
              }}
              onResetGuide={() => {
                changeGuide(true);
                go("Home");
              }}
              onOpenProjects={() => go("Projects")}
            />
          )}
        </fieldset>
        {busy && (
          <p className="save-feedback working-label" role="status">
            Saving…
          </p>
        )}
      </dialog>
      <WorkspaceSpotlightTour
        open={tourOpen}
        workspaceId={me.id + "-" + w.id}
        onClose={() => setTourOpen(false)}
        onComplete={() =>
          tell("Interactive tour completed. You can replay it anytime from Help (?).")
        }
        onNavigate={(v) => go(v)}
      />
    </div>
  );
}
