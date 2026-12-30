"use client";
import React, { useState } from "react";
import { VelocityTiltCard, useScene } from "@strata/ui";

const stations = [
  {
    name: "AI",
    date: "Plan",
    x: 120,
    y: 315,
    h: 45,
    fill: "#cbff37",
    side: "#83b313",
    note: "Draft a project plan from a brief when Gemini is connected.",
  },
  {
    name: "Docs",
    date: "Notes",
    x: 282,
    y: 222,
    h: 72,
    fill: "#ffdf63",
    side: "#dba721",
    note: "Keep meeting decisions and project notes close to your work.",
  },
  {
    name: "Chat",
    date: "Discuss",
    x: 444,
    y: 315,
    h: 54,
    fill: "#27efa9",
    side: "#05b483",
    note: "Discuss a task and flag a change to its due date.",
  },
  {
    name: "Tasks",
    date: "Track",
    x: 606,
    y: 222,
    h: 117,
    fill: "#416cff",
    side: "#234ac7",
    note: "See who owns each task and what depends on it.",
  },
  {
    name: "Team",
    date: "Invite",
    x: 768,
    y: 315,
    h: 72,
    fill: "#7732de",
    side: "#49119b",
    note: "Invite a teammate and share the same project schedule.",
  },
];

const seq = (n: number) => Array.from({ length: n }, (_, i) => i);
const delay = (n: number) => ({ animationDelay: n + "s" });
function Solid({
  w,
  d,
  h,
  color,
  side,
  children,
}: {
  w: number;
  d: number;
  h: number;
  color: string;
  side: string;
  children?: React.ReactNode;
}) {
  return (
    <g transform={`translate(0 ${-h})`}>
      <path
        fill={side}
        d={`M${-w} 0L0 ${w * 0.574} ${d} ${(w - d) * 0.574}v${h}L0 ${w * 0.574 + h} ${-w} ${h}Z`}
      />
      <path opacity=".26" d={`M0 ${w * 0.574}l${d} ${-d * 0.574}v${h}l${-d} ${d * 0.574}Z`} />
      <path
        fill={color}
        d={`M${-w} 0L${d - w} ${-d * 0.574} ${d} ${(w - d) * 0.574} 0 ${w * 0.574}Z`}
      />
      {children}
    </g>
  );
}
function Cube({ i, size = 16, h = size }: { i: number; size?: number; h?: number }) {
  const s = stations[i]!;
  return <Solid w={size} d={size} h={h} color={s.fill} side={s.side} />;
}
function Building({ i }: { i: number }) {
  const s = stations[i]!,
    w = [72, 80, 111, 109, 74][i]!,
    d = [75, 80, 74, 109, 110][i]!,
    light = i > 2 ? "white" : "#14200b";
  const label = (
    <g transform={`translate(${-w} 0) matrix(1 -.574 1 .574 0 0)`} fill={light}>
      <text x="8" y="15" fontFamily="monospace" fontSize="10">
        0{i + 1}
      </text>
      <text x="8" y="34" fontSize="19" letterSpacing="-.8">
        {s.name}
      </text>
      {i === 3 &&
        seq(16).map((k) => (
          <rect
            key={k}
            x={8 + (k % 8) * 12}
            y={56 + Math.floor(k / 8) * 12}
            width="10"
            height="10"
            fill="#163fb4"
            className="charge"
            style={delay(k * 0.2)}
          />
        ))}
      {i === 0 &&
        seq(4).map((k) => (
          <rect
            key={k}
            x={9 + k * 11}
            y="44"
            width="8"
            height="8"
            className="lit"
            style={delay(k * 0.18)}
          />
        ))}
    </g>
  );
  if (i === 1)
    return (
      <>
        {["DECISIONS", "NOTES", "DOCUMENTS"].map((name, k) => (
          <g key={k} transform={`translate(0 ${-k * 24})`}>
            <g className="sheets" style={{ "--lift": -k * 5 + "px" } as React.CSSProperties}>
              <Solid
                w={w}
                d={d}
                h={23}
                color={k === 2 ? "#fff2b5" : "#ffe97a"}
                side={["#cca722", "#ebbf23", "#dcc987"][k]!}
              >
                <text
                  transform="translate(-75 0) skewY(29.85)"
                  y="16"
                  fontFamily="monospace"
                  fontSize="10"
                >
                  {name}
                </text>
                {k === 2 && label}
              </Solid>
            </g>
          </g>
        ))}
      </>
    );
  return (
    <Solid w={w} d={d} h={s.h} color={s.fill} side={s.side}>
      {label}
      <g
        transform={`translate(${-w} 0) skewY(29.85)`}
        fontFamily="monospace"
        fontSize="10"
        fill={light}
      >
        <text x="6" y="15">
          {["PLAN · SCOPE", "", "MESSAGES", "PROJECTS", "ROLES"][i]}
        </text>
        {i === 3 ? (
          <>
            {[0, 1].map((row) => (
              <g key={row} transform={`translate(0 ${row * 43})`}>
                {row === 1 && (
                  <text x="6" y="15">
                    TESTS
                  </text>
                )}
                {seq(8).map((k) => (
                  <rect
                    key={k}
                    className="lit"
                    style={delay(-k * 0.25 - row)}
                    x={6 + k * 12}
                    y="20"
                    width="10"
                    height="13"
                    fill={row ? "#caff26" : "#d6e1ff"}
                  />
                ))}
              </g>
            ))}
          </>
        ) : (
          <text x="6" y="29">
            {s.date.toUpperCase()}
          </text>
        )}
        {i === 4 &&
          seq(12).map((k) => (
            <rect
              key={k}
              x={5 + (k % 6) * 11}
              y={37 + Math.floor(k / 6) * 14}
              width="9"
              height="11"
              opacity=".45"
            />
          ))}
      </g>
      <g transform={`translate(0 ${w * 0.574}) skewY(-29.85)`}>
        {i === 3 && (
          <text x="6" y="14" fontFamily="monospace" fontSize="10" fill="white">
            TASK BOARD
          </text>
        )}
        {seq(i === 3 ? 48 : i === 4 ? 24 : i === 0 ? 3 : 8).map((k) => {
          const cols = i === 0 ? 3 : 8,
            dx = (d - 10) / cols,
            dy = (s.h - (i === 3 ? 23 : 12)) / (i === 3 ? 6 : i === 4 ? 3 : 1);
          return (
            <rect
              key={k}
              className="lit"
              style={delay((-k % cols) * 0.24 - Math.floor(k / cols) * 0.08)}
              x={6 + (k % cols) * dx}
              y={(i === 3 ? 18 : 6) + Math.floor(k / cols) * dy}
              width={dx - 3}
              height={dy - 3}
              fill={i === 3 ? "#d7e3ff" : i === 4 ? "#9646d8" : "#10261a"}
            />
          );
        })}
      </g>
    </Solid>
  );
}
function Floor() {
  return (
    <>
      {seq(26).flatMap((row) =>
        seq(18).map((col) => {
          const x = -312 + col * 72 + (row % 2) * 36,
            y = row * 20.66;
          const distances = stations.map((s) => Math.abs(s.x - x) + Math.abs(s.y - y) / 0.574);
          const min = Math.min(...distances),
            i = distances.indexOf(min);
          return (
            <g key={row * 18 + col} transform={`translate(${x} ${y})`}>
              <path
                d="M-34.5 0 0 -19 34.5 0 0 19Z"
                fill={min < 197 ? stations[i]!.fill : (col + row) % 5 ? "#fff" : "#f7f9f8"}
                opacity={min < 197 ? 0.13 + (197 - min) / 710 : 1}
              />
            </g>
          );
        }),
      )}
    </>
  );
}
export function LaunchCity() {
  const [active, set] = useState(0),
    [hover, point] = useState<number | null>(null);
  const scene = useScene(),
    current = hover ?? active,
    station = stations[current]!;
  React.useEffect(() => {
    if (!scene.running || hover !== null) return;
    const timer = setTimeout(() => set((n) => (n + 1) % 5), 4600);
    return () => clearTimeout(timer);
  }, [scene.running, active, hover]);
  return (
    <div className="launch-city scene" ref={scene.ref} data-still={!scene.running}>
      <svg viewBox="-245 -8 1175 518" aria-hidden="true" onPointerLeave={() => point(null)}>
        <rect x="-245" width="1175" height="510" fill="#edf2ef" />
        <Floor />
        {stations.slice(1).map((s, i) => {
          const prev = stations[i]!;
          return (
            <g key={i} transform={`translate(${prev.x} ${prev.y})`}>
              <path stroke="#0b120e" strokeWidth="26" d={`M0 0l162 ${s.y - prev.y}`} />
              {seq(3).map((k) => (
                <g
                  key={k}
                  className={i % 2 ? "transfer-down" : "transfer-up"}
                  style={delay(-k * 0.8667 - i * 0.62)}
                >
                  <Cube i={0} size={12} />
                </g>
              ))}
            </g>
          );
        })}
        {seq(5).map((i) =>
          seq(i === 3 || i === 2 || i === 1 ? 3 : 4).map((k) => {
            const x = [204, 333, 566, 471, 748][i]! + k * 38,
              y = [357, 135, 447, 55, 103][i]! + k * (i === 1 || i === 2 ? -22 : 22);
            return (
              <g key={k} transform={`translate(${x} ${y})`}>
                {seq(4).map((j) => (
                  <path
                    key={j}
                    d="M-18 0 0 -10 18 0 0 10Z"
                    transform={`translate(${(j - 3) * 19} ${(j - 3) * (i === 1 || i === 2 ? -11 : 11)})`}
                    fill={stations[i]!.fill}
                    className="route-glow"
                    style={delay(i * 1.55 + j * 0.12 + k * 0.09)}
                  />
                ))}
                <path fill={stations[i]!.fill} d="M-14 0 0 -8 14 0 0 8Z" />
                <g className="city-satellite" style={delay(i * 1.55 + k * 0.12)}>
                  {i === 1 ? (
                    seq(k + 2).map((j) => (
                      <g key={j} transform={`translate(0 ${-j * 8})`}>
                        <Cube i={1} h={6} size={22} />
                      </g>
                    ))
                  ) : (
                    <Cube i={i} size={19} h={i === 3 ? 36 : 20} />
                  )}
                  {i === 3 && <path fill="#cbff37" d="M-7 -36 0 -40 7 -36 0 -32Z" />}
                </g>
              </g>
            );
          }),
        )}
        {[1, 3, 0, 2, 4].map((i) => {
          const s = stations[i]!;
          return (
            <g
              key={i}
              transform={`translate(${s.x} ${s.y})`}
              onPointerEnter={(e) => {
                if (e.pointerType === "mouse") point(i);
              }}
              onPointerLeave={() => point(null)}
              onClick={() => set(i)}
              style={{ cursor: "pointer" }}
            >
              <path d="M-88 0 0 -51 88 0 0 51Z" opacity=".1" transform="translate(0 6)" />
              <g className="rise-building" style={delay(i * 0.08)}>
                <g className={hover === i ? "building raised" : "building"}>
                  <Building i={i} />
                </g>
              </g>
            </g>
          );
        })}
      </svg>
      <div className="city-card" data-preview={hover!==null}>
        <div className="city-nav" role="group" aria-label="Explore Strata">
          {stations.map((s, i) => (
            <button
              key={i}
              title={s.name}
              aria-pressed={i === current}
              onClick={() => set(i)}
              onFocus={() => set(i)}
            >
              {s.name}
            </button>
          ))}
        </div>
        <div className="city-caption">
          <i className="city-progress" key={active+"-"+hover} aria-hidden="true"/>
          <div className="city-note" key={current}>
            <strong>
              {station.date} / {station.name}
            </strong>{" "}
            {station.note}
          </div>
          {!scene.reduced && (
            <button type="button" onClick={() => scene.pause(!scene.paused)}>
              {scene.paused ? "Play" : "Pause"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export const events = [
  ["Brief", "01", "Guest Checkout requested for the March 12 campaign."],
  ["Scope", "01", "Account creation is out of scope."],
  ["Tests", "01", "The existing regression ticket includes mobile Safari."],
  ["API", "02", "Mina reports the partner sandbox outage."],
  ["Copy", "05", "Marketing copy keeps its original deadline."],
  ["API", "09", "Earliest reported API handoff."],
  ["Notes", "09", "Rollback notes remain a separate release gate."],
  ["UI", "10", "Jon starts integration the next working day."],
  ["UI", "11", "The second integration day finishes."],
  ["QA", "12", "Pri starts regression on Friday."],
  ["Target", "12", "The original campaign date stays on record."],
  ["Release", "15", "Monday is the earliest forecast after regression."],
] as const;
export function ActivityPad() {
  const [index, set] = useState(3);
  const [pin, lock] = useState<number | null>(null);
  const current = pin ?? index;
  return (
    <div className="activity-band">
      <div>
        <span className="strata-label-pill">March 2027 · Example launch</span>
        <h2>Follow the handoffs.</h2>
        <p className="mb-5">
          Explore the dates behind the forecast. Select a tile to pin its details.
        </p>
        <div className="event-note" key={current}>
          <strong>
            {events[current]![0]} / Mar {events[current]![1]}
          </strong>
          <br />
          {events[current]![2]}
        </div>
      </div>
      <VelocityTiltCard className="pad-scene">
        <div className="tile-pad">
          {events.map(([label, day], i) => (
            <button
              key={i}
              style={{ background: ["#f1ffc6", "#fff1ae", "#ccdeff", "#afffe3"][i % 4] }}
              aria-pressed={pin === i}
              data-current={i === current}
              onFocus={() => set(i)}
              onMouseEnter={() => set(i)}
              onClick={() => {
                set(i);
                lock(pin === i ? null : i);
              }}
            >
              {label}
              <br />
              Mar {day}
            </button>
          ))}
        </div>
      </VelocityTiltCard>
    </div>
  );
}
