import { useState } from "react";
import { criticalPath, workingDate } from "../lib/critical";
import type { Task } from "../lib/team";
export function Timeline({
  tasks,
  today,
  target,
  open,
}: {
  tasks: Task[];
  today: string;
  target: string;
  open: (t: Task) => void;
}) {
  const [scale, set] = useState(32),
    [offset, page] = useState(0);
  const { order, parents, ranges, length, byId } = criticalPath(tasks);
  if (!length) return <p>No remaining work to schedule.</p>;
  const start = Math.min(offset, Math.floor((order.length - 1) / 50) * 50),
    visible = order.slice(start, start + 50);
  const finish = workingDate(today, length - 1);
  const unit = Math.min(scale, 30000 / length),
    width = Math.max(400, unit * length + 40),
    stride = Math.max(1, Math.ceil(90 / unit));
  return (
    <div className="plan-chart">
      <h3>Earliest finish · {finish}</h3>
      <p>
        {length} working days from {workingDate(today, 0)}.{" "}
        {target &&
          (finish > target
            ? "Later than target " + target + ". "
            : "Within target " + target + ". ")}
        Assumes parallel work and one day per open task unless edited. Red bars have no slack. This
        estimate leaves committed dates unchanged.
      </p>
      <div className="actions">
        <button onClick={() => set(Math.max(8, scale / 2))}>Zoom out timeline</button>
        <button onClick={() => set(Math.min(128, scale * 2))}>Zoom in timeline</button>
        {order.length > 50 && (
          <>
            <button disabled={!start} onClick={() => page(start - 50)}>
              Previous 50
            </button>
            <span>
              {start + 1}–{start + visible.length} of {order.length}
            </span>
            <button disabled={start + 50 >= order.length} onClick={() => page(start + 50)}>
              Next 50
            </button>
          </>
        )}
      </div>
      <div
        style={{ overflow: "auto", maxHeight: 480 }}
        tabIndex={0}
        data-lenis-prevent=""
        role="region"
        aria-label="Gantt schedule"
      >
        <div style={{ width: width + 170, position: "relative" }}>
          <div className="schedule-axis" style={{ marginLeft: 170, height: 32 }}>
            {Array.from({ length: Math.ceil(length / stride) }, (_, i) => (
              <small key={i} style={{ position: "absolute", left: 170 + i * stride * unit }}>
                {workingDate(today, i * stride)}
              </small>
            ))}
          </div>
          <svg
            style={{ position: "absolute", left: 170, top: 32, pointerEvents: "none" }}
            aria-hidden="true"
            width={width}
            height={visible.length * 56}
          >
            {visible.map((key, i) => {
              const r = ranges.get(key)!;
              return (
                <g key={key}>
                  {parents.get(key)!.map((p) => {
                    const j = visible.indexOf(p);
                    if (j < 0) return null;
                    const x = ranges.get(p)!.end * unit,
                      y = i * 56 + 28;
                    return (
                      <path
                        key={p}
                        d={`M${x - 2} ${j * 56 + 28} V${y} H${r.start * unit + 1}`}
                        stroke="#52675e"
                        fill="none"
                        strokeWidth="2"
                      />
                    );
                  })}
                  <rect
                    x={r.start * unit}
                    y={i * 56 + 20}
                    rx="4"
                    width={Math.max(2, (r.end - r.start) * unit - 2)}
                    height="16"
                    fill={r.float ? "#3861db" : "#b43931"}
                  />
                </g>
              );
            })}
          </svg>
          {visible.map((key) => {
            const task = byId.get(key)!,
              r = ranges.get(key)!;
            return (
              <button
                key={key}
                className="chart-row" aria-label={task.title+", "+workingDate(today,r.start)+" to "+workingDate(today,r.end-1)+", "+(r.float?r.float+" days slack":"Critical")}
                onClick={() => open(task)}
                title={
                  task.title +
                  " · " +
                  workingDate(today, r.start) +
                  " to " +
                  workingDate(today, r.end - 1)
                }
              >
                <b>{task.title}</b>
                <small>
                  {r.end - r.start}d · {r.float ? r.float + "d slack" : "Critical"}
                </small>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
