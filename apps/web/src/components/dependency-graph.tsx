"use client";
import { useId, useRef, useState, useEffect, useMemo } from "react";
import { Network, ArrowUpRight, Link2 } from "lucide-react";
import { criticalPath } from "../lib/critical";
import { dependencyMap } from "../lib/dependency-map";
import type { Task } from "../lib/team";
import styles from "./dependency-graph.module.css";

export function DependencyGraph({
  tasks,
  open,
  edit,
  link,
}: {
  tasks: Task[];
  open: (task: Task) => void;
  edit: (task: Task) => void;
  link: (task: Task, from: string) => void;
}) {
  const [zoom, scale] = useState(1),
    [critical, toggle] = useState(false),
    [hint, show] = useState("");
  const drag = useRef<{ x: number; y: number } | null>(null);
  const plan = useMemo(() => criticalPath(tasks), [tasks]);
  const graph = useMemo(() => dependencyMap(tasks), [tasks]);
  const [selected, select] = useState("");
  const [vertical, orient] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const arrow = useId().replace(/:/g, "");
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => orient(entry!.contentRect.width < 510));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const { byId, depth, next, order, parents, trace } = graph;
  const active =
    byId.get(selected) ||
    byId.get(order.find((id) => next.get(id)!.length && byId.get(id)!.status !== "Done") || "") ||
    tasks[0]!;
  const id = active.id;
  const before = trace(id, true),
    after = trace(id);
  const large = tasks.length > 60;
  const layers: string[][] = [];
  if (large) {
    for (const group of [parents.get(id)!, [id], next.get(id)!])
      if (group.length) layers.push(group);
  } else {
    for (const key of order) (layers[depth.get(key) || 0] ??= []).push(key);
  }
  const columns = layers.length,
    rows = Math.max(1, ...layers.map((group) => group.length));
  const w = 204,
    h = 98,
    margin = 22;
  const dx = w + (vertical ? 22 : 74),
    dy = h + (vertical ? 58 : 24);
  const width = margin * 2 + (vertical ? rows : columns) * dx - (dx - w);
  const height = margin * 2 + (vertical ? columns : rows) * dy - (dy - h);
  const points = new Map<string, { x: number; y: number; level: number }>();
  layers.forEach((group, i) =>
    group.forEach((key, j) => {
      const lane = j + (rows - group.length) / 2;
      points.set(key, {
        x: margin + (vertical ? lane : i) * dx,
        y: margin + (vertical ? i : lane) * dy,
        level: i,
      });
    }),
  );
  const edges = [...points].flatMap(([to, b]) =>
    parents.get(to)!.flatMap((from) => {
      const a = points.get(from);
      if (!a) return [];
      const skip = b.level - a.level > 1;
      const x = a.x + w / 2,
        y = a.y + h / 2,
        endX = b.x + w / 2,
        endY = b.y + h / 2;
      const d = vertical
        ? skip
          ? `M${x} ${a.y + h} v16 H9 V${b.y - 16} H${endX} V${b.y - 4}`
          : `M${x} ${a.y + h} C${x} ${a.y + h + 34} ${endX} ${b.y - 34} ${endX} ${b.y - 4}`
        : skip
          ? `M${a.x + w} ${y} h20 V9 H${b.x - 20} V${endY} H${b.x - 4}`
          : `M${a.x + w} ${y} C${a.x + w + 42} ${y} ${b.x - 42} ${endY} ${b.x - 4} ${endY}`;
      const highlighted =
        (before.has(from) && (to === id || before.has(to))) ||
        ((from === id || after.has(from)) && after.has(to));
      return [
        <path
          key={JSON.stringify([from, to])}
          d={d}
          markerEnd={"url(#" + arrow + ")"}
          className={
            critical &&
            plan.ranges.get(from)?.float === 0 &&
            plan.ranges.get(to)?.float === 0 &&
            plan.ranges.get(from)?.end === plan.ranges.get(to)?.start
              ? styles.critical
              : highlighted
                ? styles.highlight
                : undefined
          }
        />,
      ];
    }),
  );
  function choose(key: string) {
    select(key);
    requestAnimationFrame(() =>
      scroller.current
        ?.querySelector('[aria-pressed="true"]')
        ?.scrollIntoView({ block: "nearest", inline: "center" }),
    );
  }
  const count = Array.from(parents.values()).reduce((n, list) => n + list.length, 0);
  return (
    <section className={styles.shell} aria-label="Dependency graph">
      <div className={styles.bar}>
        <strong>
          <Network size={18} /> Dependency graph
        </strong>
        <span>
          {tasks.length} {tasks.length === 1 ? "task" : "tasks"} &middot; {count}{" "}
          {count === 1 ? "link" : "links"}
        </span>
        <select aria-label="Trace task" value={id} onChange={(e) => choose(e.target.value)}>
          {tasks.map((t) => (
            <option key={t.id} value={t.id}>
              {t.key} &middot; {t.title}
            </option>
          ))}
        </select>
      </div>
      <div className={styles.bar}>
        <button aria-label="Zoom out graph" onClick={() => scale(Math.max(0.1, zoom - 0.15))}>
          −
        </button>
        <span>{Math.round(zoom * 100)}%</span>
        <button aria-label="Zoom in graph" onClick={() => scale(Math.min(2, zoom + 0.15))}>
          +
        </button>
        <button
          onClick={() =>
            scale(Math.min(1, (scroller.current?.clientWidth || width) / width, 420 / height))
          }
        >
          Fit graph
        </button>
        <button onClick={() => scale(1)}>Reset zoom</button>
        <button aria-pressed={critical} onClick={() => toggle(!critical)}>
          Critical path
        </button>
        <span role="status">
          {hint ||
            (critical
              ? "Red marks open tasks with zero slack."
              : "Drag a prerequisite onto its successor or use Edit dependencies.")}
        </span>
      </div>
      <div
        onPointerDown={(e) => {
          if (e.pointerType === "mouse" && !(e.target as Element).closest("button")) {
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current = {
              x: e.clientX + e.currentTarget.scrollLeft,
              y: e.clientY + e.currentTarget.scrollTop,
            };
          }
        }}
        onPointerMove={(e) => {
          if (drag.current) {
            e.currentTarget.scrollLeft = drag.current.x - e.clientX;
            e.currentTarget.scrollTop = drag.current.y - e.clientY;
          }
        }}
        onLostPointerCapture={() => {
          drag.current = null;
        }}
        ref={scroller}
        className={styles.scroll}
        tabIndex={0}
        role="group"
        aria-label="Project task connections"
        data-lenis-prevent=""
      >
        <div className={styles.canvas} style={{ width, height, zoom }}>
          <svg width={width} height={height} aria-hidden="true">
            <defs>
              <marker id={arrow} markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
                <polygon points="0,0 6,3 0,6" fill="#4566b6" />
              </marker>
            </defs>
            {edges}
          </svg>
          {[...points].map(([key, { x, y }]) => {
            const t = byId.get(key)!;
            const prev = parents.get(key)!;
            const waiting = t.status !== "Done" && prev.some((p) => byId.get(p)?.status !== "Done");
            const state = t.status === "Blocked" ? "Blocked" : waiting ? "Waiting" : t.status;
            return (
              <button
                key={key}
                draggable
                onDragStart={(e) => {
                  show("");
                  e.dataTransfer.setData("application/x-strata-link", key);
                }}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const from = e.dataTransfer.getData("application/x-strata-link");
                  if (!byId.has(from)) return;
                  if (from === key || trace(key).has(from))
                    return show("This link would create a cycle.");
                  if (prev.includes(from)) return show("Already linked.");
                  link(t, from);
                  select(key);
                }}
                data-critical={critical && plan.ranges.get(key)?.float === 0}
                className={styles.node}
                style={{ left: x, top: y, width: w, height: h }}
                aria-pressed={key === id}
                title={t.title}
                aria-label={
                  t.key +
                  " " +
                  t.title +
                  ", " +
                  state +
                  (prev.length
                    ? ", depends on " + prev.map((p) => byId.get(p)?.title).join(", ")
                    : "")
                }
                onClick={() => choose(key)}
              >
                <span>
                  {t.key}
                  <em data-state={state}>{state}</em>
                </span>
                <b>{t.title}</b>
                <span>
                  {t.due || "No due date"}
                  {after.has(key) && <span>Downstream</span>}
                </span>
              </button>
            );
          })}
        </div>
      </div>
      <div className={styles.bar}>
        <div aria-live="polite">
          <b>{active.title}</b>
          <br />
          {count ? (
            <>
              {before.size} upstream &middot; {after.size} downstream
              {large ? " (direct links shown)" : ""}
            </>
          ) : tasks.length === 1 ? (
            "Create another task to link work."
          ) : (
            "Choose a task and edit its prerequisites."
          )}
        </div>
        <button onClick={() => open(active)}>
          Open task <ArrowUpRight size={15} />
        </button>
        {tasks.length > 1 && (
          <button className="primary" onClick={() => edit(active)}>
            <Link2 size={15} /> Edit dependencies
          </button>
        )}
      </div>
    </section>
  );
}
