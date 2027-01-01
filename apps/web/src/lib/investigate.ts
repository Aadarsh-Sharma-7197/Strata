import { editTask } from "./assistant-operations";
import { z } from "zod";
import {
  projectGraph,
  options,
  parseFinish,
  type Plan,
  type Scenario,
} from "./intelligence-schedule";
import { workingDate } from "./critical";
import { rank } from "./retrieval";
import { privateSource } from "./imports";
import { matchProductGuide } from "./assistant-registry";
import type { Data, Member } from "./team";
import { isWorkingDay } from "@strata/domain";
import { calendar } from "./team";

export const question = z
  .object({
    project: z.string().max(120),
    text: z.string().trim().min(1).max(500),
    task: z.string().max(120).optional(),
    selected: z.string().max(120).optional(),
    noTransfer: z.boolean().optional(),
    deadlineFirst: z.boolean().optional(),
    estimate: z.string().date().optional(),
    ai: z.boolean().optional(),
  })
  .strict();
export type Question = z.infer<typeof question>;
export type Ref = { id: string; title: string; detail: string; kind: string };
export type Finding = {
  heading: string;
  text: string;
  refs: Ref[];
  plans: Plan[];
  follow: string[];
  task?: string;
  selected?: string;
  draft?: boolean;
  noTransfer: boolean;
  deadlineFirst: boolean;
  ai?: string;
  citations?: { id: string; quote: string }[];
  note?: string;
  actions?: string[];
  edit?: string;
  assignment?: { task: string; owner: string };
  recommended?: string;
};
export function intent(text: string) {
  const q = text.toLowerCase();
  if (/\b(?:re)?assign\b.*\bto\b/.test(q)) return "assign";
  if (/what changed|decision history|who approved|last week|why did .*move|yesterday/.test(q))
    return "history";
  if (
    /workload|overload|most pending|who could help|redistribute|team capacity/.test(q) &&
    !/least|avoid|option/.test(q)
  )
    return "load";
  if (
    /my tasks|daily brief|my work|should i|waiting for me|my overdue|what can i|my priorities/.test(
      q,
    )
  )
    return "mine";
  if (/meetings?|transcript|meeting notes/.test(q)) return "meeting";
  if (/documents?|runbook|search|find |summar|requirements|brief says/.test(q)) return "search";
  if (/prepar|apply|approv|final changes|proposal|review them/.test(q)) return "draft";
  if (/what if|what happens|simulate|timeline|finishes|move |change .*date|deadline to/.test(q))
    return "simulate";
  if (
    /recover|options?|compare|solution|still meet|parallel|original deadline|avoid|least|reassign|prioritize the|plan [123]/.test(
      q,
    )
  )
    return "recover";
  if (/delay|late\b|slip|why|blocking|blocker|at risk|depend|critical path|slack/.test(q))
    return "investigate";
  if (/help|how do i|guide|how to|create a project/.test(q)) return "guide";
  if (/status|progress|health|overview|remaining|unfinished|completed|deadline|hello|^hi\b/.test(q))
    return "summary";
  return "search";
}
export function evidence(d: Data, project: string, q: string, semantic: string[] = []): Ref[] {
  const p = d.projects.find((p) => p.id === project);
  if (!p) return [];
  const rows = [
    ...d.notes
      .filter((n) => n.project === project && !privateSource(n.ref))
      .slice(0, 100)
      .map((n) => ({ ...n, kind: n.type })),
    ...d.messages
      .filter((m) => m.project === project)
      .slice(0, 160)
      .map((m) => ({ ...m, title: "Team discussion", kind: "Message" })),
    ...d.tasks
      .filter((t) => t.project === project)
      .slice(0, 240)
      .map((t) => ({ ...t, kind: t.key })),
    { ...p, kind: "Project" },
  ];
  const chunks = rows.flatMap((r) =>
    Array.from({ length: Math.max(1, Math.min(32, Math.ceil(r.body.length / 760))) }, (_, i) => ({
      id: r.id,
      title: r.title,
      body: r.body.slice(i * 760, i * 760 + 840),
      kind: r.kind,
    })),
  );
  const scored = rank(chunks, q);
  const unique = new Map<string, Ref>();
  for (const hit of [
    ...scored,
    ...semantic.flatMap((id) => chunks.find((c) => c.id === id) ?? []),
  ]) {
    const r = rows.find((r) => r.id === hit.id);
    if (!r || unique.has(hit.id)) continue;
    unique.set(hit.id, {
      id: hit.id,
      title: hit.title,
      kind: r.kind,
      detail: hit.body.slice(0, 840),
    });
    if (unique.size === 6) break;
  }
  return [...unique.values()];
}
export function investigate(
  data: Data,
  members: Member[],
  user: string,
  today: string,
  input: Question,
  semantic: string[] = [],
  timezone = "UTC",
): Finding {
  const { project, tasks, graph } = projectGraph(data, input.project),
    q = input.text.toLowerCase(),
    topic = intent(q);
  const name = (id: string) => members.find((m) => m.id === id)?.name || "Unassigned";
  const out: Finding = {
    heading: project.title,
    text: "",
    refs: [],
    plans: [],
    follow: ["Why are we delayed?", "What should I work on today?", "What changed and why?"],
    noTransfer: /allow reassignment/.test(q)
      ? false
      : !!input.noTransfer ||
        /avoid.*reassign|no reassignment|least.*workload|without.*reassign/.test(q),
    deadlineFirst: /least.*workload|preserve scope/.test(q)
      ? false
      : !!input.deadlineFirst || /prioritize.*deadline|fastest/.test(q),
  };
  const open = tasks.filter((t) => t.status !== "Done"),
    blocked = open.filter((t) => t.status === "Blocked" || graph.parents.get(t.id)?.length);
  const late = open.filter((t) => t.due && t.due < today);
  const ref = (id: string): Ref => {
    const t = tasks.find((t) => t.id === id)!;
    const r = graph.ranges.get(id);
    return {
      id,
      title: t.title,
      kind: t.key,
      detail: [
        name(t.owner),
        t.status,
        t.priority + " priority",
        t.due || "No date",
        r && open.every((t) => t.duration)
          ? workingDate(today, r.start) +
            " – " +
            workingDate(today, r.end - 1) +
            " · " +
            r.float +
            "d slack"
          : "",
      ]
        .filter(Boolean)
        .join(" · "),
    };
  };
  const summary =
    tasks.length -
    open.length +
    " of " +
    tasks.length +
    " tasks complete. " +
    late.length +
    " overdue, " +
    blocked.length +
    " blocked or waiting.";
  const risks = data.risks.filter((r) => r.project === project.id),
    pending = risks.filter((r) => r.state === "Pending");
  try {
    const change = editTask(data, project.id, input.text, input.task);
    if (change) {
      out.heading = "Proposed task change";
      out.edit = change.summary;
      out.text = change.summary;
      return out;
    }
  } catch (e) {
    out.heading = "Check this change";
    out.text =
      e instanceof Error && e.name === "Error"
        ? e.message
        : "Check the title, duration and dependencies.";
    return out;
  }
  if (topic === "assign") {
    const [subject = "", target = ""] = q.split(/\s+to\s+/);
    const clean = target.replace(/[?.!]+$/, "").trim();
    const people = members.filter(
      (m) => m.name.toLowerCase() === clean || m.name.toLowerCase().split(" ")[0] === clean,
    );
    const candidates = open.filter(
      (t) =>
        subject.toUpperCase().split(/\s+/).includes(t.key) ||
        subject.includes(t.title.toLowerCase()),
    );
    const choice =
      candidates.length === 1
        ? candidates[0]
        : !candidates.length && /\b(this|it)\b/.test(subject)
          ? graph.byId.get(input.task ?? "")
          : undefined;
    out.heading = "Reassignment";
    if (!choice || people.length !== 1) {
      out.text =
        "Use one exact task key and a unique teammate name. For example, assign STR-1 to a teammate by their full name.";
      out.refs = candidates.slice(0, 5).map((t) => ref(t.id));
      return out;
    }
    const person = people[0]!;
    out.refs = [ref(choice.id)];
    if (pending.length) {
      out.text =
        "Resolve this project’s pending dates first so changing the owner doesn’t invalidate an open review.";
      return out;
    }
    if (choice.owner === person.id) {
      out.text = "This teammate already owns the task.";
      return out;
    }
    out.assignment = { task: choice.id, owner: person.id };
    out.text =
      choice.title +
      " · " +
      name(choice.owner) +
      " → " +
      person.name +
      ". This would add one open assignment to their current " +
      open.filter((t) => t.owner === person.id).length +
      ". Confirm availability first. No dates change.";
    return out;
  }
  if (topic === "guide") {
    const guide = matchProductGuide(q);
    out.heading = guide?.feature ?? "Working with Strata";
    out.text =
      guide?.explanation ??
      "Choose a project, ask about a delay or select a task to simulate a later date. Only a reviewer can approve a proposal.";
    return out;
  }
  if (topic === "mine") {
    const mine = open.filter(
      (t) =>
        t.owner === user &&
        (!q.includes("overdue") || late.includes(t)) &&
        (!q.includes("independent") || !blocked.includes(t)) &&
        (!q.includes("waiting for me") || graph.next.get(t.id)?.length),
    );
    const score = (t: (typeof tasks)[number]) =>
      (late.includes(t) ? 8 : 0) +
      (graph.next.get(t.id)?.length ? 4 : 0) +
      (t.priority === "High" ? 2 : 0) +
      (blocked.includes(t) ? 0 : 1);
    mine.sort((a, b) => score(b) - score(a) || (a.due || "z").localeCompare(b.due || "z"));
    out.heading = "Your priorities";
    out.text = mine.length
      ? mine.length +
        " matching open tasks in " +
        project.title +
        ". Overdue work comes first, then tasks others depend on, priority and readiness."
      : "No matching open assignments in this project.";
    out.refs = mine.slice(0, 10).map((t) => ({
      ...ref(t.id),
      detail: ref(t.id).detail + " · " + graph.next.get(t.id)!.length + " direct handoffs",
    }));
    return out;
  }
  if (topic === "load") {
    out.heading = "Open assignments";
    out.text =
      "Counts reflect this project only. Time available, skills and actual capacity are unknown.";
    out.refs = members
      .map((m) => {
        const list = open.filter((t) => t.owner === m.id);
        return {
          count: list.length,
          id: "",
          title: m.name,
          kind: "Team",
          detail:
            list.length +
            " open · " +
            list.filter((t) => blocked.includes(t)).length +
            " waiting · " +
            list.filter((t) => t.due && t.due <= workingDate(today, 5)).length +
            " due by " +
            workingDate(today, 5) +
            " · " +
            list.reduce((s, t) => s + (t.duration ?? 0), 0) +
            " estimated days across " +
            list.filter((t) => t.duration).length +
            " estimated tasks",
        };
      })
      .sort((a, b) => b.count - a.count)
      .slice(0, 20);
    return out;
  }
  if (topic === "history") {
    const cutoff = new Date(Date.parse(today) - (q.includes("yesterday") ? 1 : 7) * 86400000)
      .toISOString()
      .slice(0, 10);
    const within = (at: string) => {
      if (!/yesterday|last week/.test(q)) return true;
      if (!at) return false;
      const day = new Intl.DateTimeFormat("sv-SE", { timeZone: timezone }).format(new Date(at));
      return q.includes("yesterday") ? day === cutoff : day >= cutoff;
    };
    const done = risks
      .filter((r) => within(r.decisions?.at(-1)?.at ?? ""))
      .filter((r) => r.state === "Approved" || r.state === "Rejected")
      .sort((a, b) => (b.decisions?.at(-1)?.version ?? 0) - (a.decisions?.at(-1)?.version ?? 0));
    const ids = new Set([
      project.id,
      ...tasks.map((t) => t.id),
      ...risks.map((r) => r.id),
      ...data.notes.filter((n) => n.project === project.id).map((n) => n.id),
      ...data.messages.filter((m) => m.project === project.id).map((m) => m.id),
    ]);
    const recent = data.history.filter((e) => ids.has(e.target) && within(e.at));
    out.heading = "Decision history";
    out.text = done.length
      ? "Most recent decision · " +
        done[0]!.state +
        " by " +
        name(done[0]!.reviewer ?? "") +
        ". " +
        (done[0]!.recovery?.reason ?? "Open the review to inspect its evidence.")
      : "No approved or rejected schedule changes in this selection.";
    out.refs = [
      ...done.slice(0, 3).map((r) => ({
        id: r.id,
        title: tasks.find((t) => t.id === r.task)?.title ?? "Schedule",
        kind: r.state,
        detail:
          (r.state === "Rejected" ? "Not applied · " : "") +
          r.changes
            .map(
              (c) =>
                (tasks.find((t) => t.id === c.id)?.title ?? "Task") +
                " " +
                (c.from || "Undated") +
                " → " +
                (c.to || "Undated"),
            )
            .join(" · ")
            .slice(0, 750) +
          " — Report: " +
          r.body.slice(0, 240),
      })),
      ...recent.slice(0, 6).map((e) => ({
        id: e.target,
        title: e.text,
        kind: "Activity",
        detail: name(e.actor) + " · " + e.at.slice(0, 10),
      })),
    ];
    return out;
  }
  if (topic === "meeting") {
    const n = data.notes
      .filter((n) => n.project === project.id && n.type === "Meetings")
      .sort((a, b) => b.due.localeCompare(a.due))[0];
    out.heading = n?.title ?? "No meeting on file";
    out.text =
      "Latest dated meeting record. Check extracted lines against the original before creating work.";
    if (n) {
      const lines = n.body.split(/\n|(?<=[.!?])\s+/).filter(Boolean);
      out.refs = [
        { id: n.id, title: n.title, detail: n.body.slice(0, 450), kind: "Meeting" },
        ...lines
          .filter((s) => /agreed|decision|commit|action|todo|risk|blocked|\?/i.test(s))
          .slice(0, 8)
          .map((s) => ({
            id: n.id,
            title: /risk|blocked/i.test(s)
              ? "Potential blocker"
              : /agreed|decision/i.test(s)
                ? "Decision mentioned"
                : "Follow-up",
            detail: s.slice(0, 320),
            kind: "Excerpt",
          })),
      ];
      out.note = n.id;
      out.actions = lines
        .filter((l) => /^(?:[-*] )?(?:action|todo|follow.up)[: ]/i.test(l))
        .map((l) => l.replace(/^(?:[-*] )?(?:action|todo|follow.up)[: ]+/i, "").trim())
        .filter((t) => t && t.length <= 200)
        .slice(0, 12);
    } else out.text = "Save meeting notes in this project first.";
    return out;
  }
  if (topic === "search") {
    out.refs = evidence(data, project.id, input.text, semantic);
    out.heading = "Project evidence";
    out.text = out.refs.length
      ? "These excerpts match your question. Similarity is not proof of a dependency."
      : "No supporting record found. Try a task key or a more specific phrase.";
    return out;
  }
  if (topic === "summary") {
    out.text = summary;
    out.refs = [...new Set([...late, ...blocked, ...open])].slice(0, 6).map((t) => ref(t.id));
    return out;
  }
  const keys = q.toUpperCase().match(/\bSTR-\d+\b/g);
  if (keys?.some((k) => !open.some((t) => t.key === k))) {
    out.text = "That key does not match an open task in this project. Choose an active task.";
    return out;
  }
  const mentioned = open.filter(
    (t) =>
      q
        .toUpperCase()
        .match(/\bSTR-\d+\b/g)
        ?.includes(t.key) ||
      (t.title.length >= 3 && q.includes(t.title.toLowerCase())),
  );
  if (
    !mentioned.length &&
    !input.task &&
    topic === "simulate" &&
    open.length > 1 &&
    !/this task|that option|best option|these changes|the timeline/.test(q)
  ) {
    out.heading = "Choose a task";
    out.text = "Select the task to change before simulating a date.";
    out.refs = open.slice(0, 10).map((t) => ref(t.id));
    return out;
  }
  const focus = mentioned.length
    ? mentioned
    : input.task
      ? open.filter((t) => t.id === input.task)
      : pending.flatMap((r) => graph.byId.get(r.task) ?? []);
  if (focus.length > 1) {
    out.text = "Which task should I investigate? Select a task below.";
    out.refs = focus.slice(0, 12).map((t) => ref(t.id));
    out.heading = "Choose a task";
    return out;
  }
  const task =
    focus[0] ?? (!input.task ? (open.length === 1 ? open[0] : (late[0] ?? blocked[0])) : undefined);
  if (!task) {
    out.text =
      summary +
      " I cannot establish a cause from these records. Choose an open task to inspect it.";
    out.refs = open.slice(0, 6).map((t) => ref(t.id));
    return out;
  }
  out.task = task.id;
  const risk = pending.find((r) => r.task === task.id);
  const past = risks.find((r) => r.task === task.id && r.state === "Approved");
  const upstream = [...graph.trace(task.id, true)],
    down = [...graph.trace(task.id)];
  out.heading = task.title;
  out.text =
    (risk
      ? "A later finish was reported for " +
        task.title +
        ". The committed date is " +
        task.due +
        " and the reported date is " +
        risk.until +
        "."
      : past
        ? "An earlier change was approved. No new delay is confirmed."
        : late.includes(task)
          ? "This task is overdue. The record does not establish why."
          : "No confirmed delay for this task.") +
    " " +
    down.length +
    " downstream open tasks. " +
    upstream.length +
    " unfinished prerequisites.";
  const message = data.messages.find((m) => m.project === project.id && m.id === risk?.messageId);
  if (message)
    out.refs.push({
      id: message.id,
      title: name(message.actor) + " · " + message.at.slice(0, 10),
      detail: message.body.slice(0, 600),
      kind: "Reported evidence",
    });
  out.refs.push(
    ref(task.id),
    ...upstream.slice(0, 4).map((id) => ({ ...ref(id), kind: "Upstream" })),
    ...down.slice(0, 5).map((id) => ({ ...ref(id), kind: "Downstream" })),
  );
  if (!open.every((t) => t.duration))
    out.text +=
      " Missing estimates prevent a reliable critical path. Propagation uses the board’s one-day default where duration is missing.";
  else
    out.text +=
      " Schedule ranges assume weekday work from today and unrestricted parallel capacity.";
  if (!message) {
    const related = data.messages
      .filter((m) => m.project === project.id && m.task === task.id)
      .slice(0, 2);
    for (const m of related)
      out.refs.push({
        id: m.id,
        title: name(m.actor) + " · " + m.at.slice(0, 10),
        detail: m.body.slice(0, 420),
        kind: "Related discussion · not confirmed",
      });
  }
  const date =
    parseFinish(q, today, task.due) ||
    (input.task === task.id ? input.estimate : "") ||
    risk?.until;
  if (!date || !task.due) {
    out.text += " Select a dated task and enter a later finish to simulate.";
    return out;
  }
  if (
    !z.string().date().safeParse(date).success ||
    date <= task.due ||
    !isWorkingDay(date, calendar)
  ) {
    out.text += " Choose a weekday later than the committed finish.";
    return out;
  }
  const base: Scenario = {
    project: project.id,
    task: task.id,
    date,
    risk: risk?.id,
    mode: "forecast",
  };
  out.plans = options(data, members, base, out.noTransfer);
  const index = /second|option 2/.test(q)
    ? 1
    : /third|option 3/.test(q)
      ? 2
      : /first option|option 1/.test(q)
        ? 0
        : -1;
  const recommended = out.deadlineFirst
    ? [...out.plans].sort((a, b) => a.finish.localeCompare(b.finish))[0]!
    : out.plans[0]!;
  const pick =
    index >= 0
      ? out.plans[index]
      : (out.plans.find(
          (p) => p.input.mode === input.selected && !/best|least|prioritize/.test(q),
        ) ?? recommended);
  if (!pick) {
    out.text += " That option isn't available. Choose one of the calculated scenarios.";
    return out;
  }
  out.selected = pick.input.mode;
  out.recommended = recommended.input.mode;
  out.draft = topic === "draft";
  if (topic !== "investigate") {
    out.heading =
      topic === "draft"
        ? "Review your proposal"
        : topic === "simulate"
          ? "Timeline preview"
          : "Recovery options";
    out.text =
      (pick.late === null
        ? project.due
          ? "The target is outside the comparison range."
          : "No project target is recorded."
        : pick.late > 0
          ? "The last dated open task falls " +
            pick.late +
            (pick.late === 1 ? " working day" : " working days") +
            " beyond target."
          : "The dated work fits the target.") +
      " " +
      (pick.complete ? "" : "Undated work is excluded. ") +
      (pick.input.mode === "defer"
        ? "Optional scope stays open without a date."
        : pick.input.mode === "delegate"
          ? "A handoff changes ownership without shortening the work."
          : "Keeping scope and owners avoids added handoffs.") +
      " No prerequisites are removed.";
  }
  out.follow = [
    "Can we recover the deadline?",
    "Compare these options",
    "Which option creates the least additional workload?",
    "Show the timeline for that option",
    "Prepare these changes",
  ];
  return out;
}
