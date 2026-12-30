"use client";
import { useState, useEffect } from "react";
import { ArrowUpRight, ArrowRight, Pause, Play } from "lucide-react";
import { useScene } from "@strata/ui";
import { events } from "./launch-city";

const timeline = [
  ...events.slice(0, 4),
  ["Risk", "02", "The API delay puts integration and regression at risk."],
  ["Plan", "03", "The original checkout API deadline."],
  ...events.slice(4, 5),
  ["Review", "08", "Try an earlier API handoff in the forecast."],
  ...events.slice(5, 11),
  ["Buffer", "12", "The reported delay consumes the remaining launch buffer."],
  events[11],
] as const;
const colors = [
  ["#ffe991", "#fff0b1", "#ffd343", "#ffce20"],
  ["#8effd7", "#c1fbe6", "#58e8b0", "#20efa3"],
  ["#aac5ff", "#d2e1ff", "#628dff", "#366bff"],
  ["#e4ff83", "#ecffa6", "#ceff44", "#beff23"],
];
const tones = [0, 2, 3, 1, 1, 3, 3, 0, 2, 3, 0, 1, 3, 0, 1, 0];
// Project a square grid and paint the back rows before the front edges.
const keys = timeline.map(([label, date, note], i) => {
  const u = i % 4,
    v = Math.floor(i / 4);
  return {
    label,
    date,
    note,
    i,
    x: 40 + 112 * (u + v),
    y: 256 + 64 * (v - u),
    tone: colors[tones[i]!]!,
  };
});
const ordered = [...keys].sort((a, b) => a.y - b.y);
const groups = [
  ["Product", ["Overview", "#overview"], ["Features", "#features"], ["Platform", "#platform"]],
  [
    "Explore",
    ["Launch story", "#story"],
    ["Screens", "#preview"],
    ["Interactive tour", "/tour"],
    ["Launch demo", "/demo"],
    ["Timeline", "#timeline"],
  ],
  [
    "Resources",
    ["How it works", "/how-it-works"],
    ["Use cases", "#teams"],
    ["Privacy", "/privacy"],
  ],
  [
    "Account",
    ["Get started", "/signup"],
    ["Sign in", "/signin"],
    ["Reset password", "/forgot-password"],
  ],
] as const;

export function LaunchFooter({ year }: { year: number }) {
  const scene = useScene();
  const [selected, set] = useState(13);
  const [hover, point] = useState<number | null>(null);
  const [focused, focus] = useState(false);
  const current = hover ?? selected;
  const item = keys[current]!;
  useEffect(() => {
    if (!scene.running || hover !== null || focused) return;
    const timer = setTimeout(() => set((n) => (n + 1) % keys.length), 2600);
    return () => clearTimeout(timer);
  }, [scene.running, hover, focused, selected]);
  function choose(i: number) {
    set(i);
    scene.pause(true);
  }
  return (
    <div className="launch-end">
      <div
        className="launch-pad scene"
        ref={scene.ref}
        id="timeline"
        data-still={!scene.running}
        role="region"
        aria-label="Example launch timeline"
      >
        <div className="pad-label">
          <span>Follow along</span>
          {!scene.reduced && (
            <button
              aria-label={scene.paused ? "Play timeline" : "Pause timeline"}
              onClick={() => scene.pause(!scene.paused)}
            >
              {scene.paused ? <Play size={14} /> : <Pause size={14} />}
            </button>
          )}
        </div>
        <h2>
          <span>Follow every step</span>
          <span>from brief to launch.</span>
        </h2>
        <a className="pad-detail" href="/demo">
          <div key={current}>
            <small>
              <b style={{ background: item.tone[1] }}>{item.label}</b> Mar {item.date} 2027{" "}
              <ArrowUpRight size={17} />
            </small>
            {item.note}
          </div>
        </a>
        <svg
          className="launch-keys"
          viewBox="0 0 960 650"
          role="group"
          aria-label="Guest checkout milestones"
        >
          <g aria-hidden="true">
            <path fill="#0a100c" opacity=".16" d="M12 363 480 96 948 363 480 630Z" />
            <path fill="#2e332e" d="M12 292 480 25 948 292 480 559Z" />
            <path fill="#080e0c" d="M12 292 480 559V596L12 329Z" />
            <path fill="#111914" d="M480 559 948 292V329L480 596Z" />
            <text fill="#caff36" transform="translate(28 325) skewY(29.7)">
              STRATA / 01
            </text>
            <text fill="#bed6ff" transform="translate(498 574) skewY(-29.7)">
              GUEST CHECKOUT
            </text>
          </g>
          {ordered.map(({ x, y, label, date, note, i, tone }) => (
            <g
              key={i}
              transform={`translate(${x} ${y})`}
              role="button"
              tabIndex={0}
              aria-label={label + ", March " + date + ". " + note}
              aria-pressed={current === i}
              onPointerEnter={(e) => {
                if (e.pointerType === "mouse") point(i);
              }}
              onPointerLeave={() => point(null)}
              onFocus={() => {
                focus(true);
                point(null);
                set(i);
              }}
              onBlur={() => focus(false)}
              onClick={() => choose(i)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  choose(i);
                }
              }}
            >
              <path fill="transparent" d="M0 0 100 -57 200 0V37L100 94 0 37Z" />
              <g className="cap">
                <path fill={tone[0]} d="M0 0 100 57V94L0 37Z" />
                <path fill={tone[2]} d="M100 57 200 0V37L100 94Z" />
                <g transform="matrix(1 -.57 1 .57 0 0)">
                  <rect width="100" height="100" fill={current === i ? tone[3] : tone[0]} />
                  <rect
                    x="7"
                    y="7"
                    width="86"
                    height="86"
                    fill={current === i ? tone[3] : tone[1]}
                  />
                  <text x="13" y="28" fill={current === i && tones[i] === 2 ? "white" : "#09130e"}>
                    {label.toUpperCase()}
                    <tspan x="13" dy="19">
                      MAR {date}
                    </tspan>
                  </text>
                </g>
              </g>
            </g>
          ))}
        </svg>
        <div className="pad-actions">
          <p>
            Explore the Guest Checkout launch. Select a key to see how one delayed handoff changes
            the release date.
          </p>
          <div>
            <a href="/demo">Try the forecast</a>
            <a href="/signup">
              Create your workspace <ArrowRight size={18} />
            </a>
          </div>
        </div>
      </div>
      <footer className="launch-footer">
        <div className="footer-map">
          <div className="footer-intro">
            <a href="#overview" aria-label="Back to top">
              <svg width="18" height="25" viewBox="0 0 18 25" aria-hidden="true">
                <path fill="white" d="M0 0h5v5H0zm5 5h5v5H5zm5 5h5v5h-5zm-5 5h5v5H5zm-5 5h5v5H0z" />
              </svg>
              <i />
            </a>
            <p>
              Strata connects projects, conversations and decisions so teams can see what changes
              when a deadline moves.
            </p>
          </div>
          {groups.map(([name, ...links]) => (
            <nav key={name} aria-label={"Footer " + name}>
              <h3>{name}</h3>
              {links.map(([label, href]) => (
                <a key={label} href={href}>
                  {label}
                </a>
              ))}
            </nav>
          ))}
        </div>
        <div className="footer-line">
          <span>Strata / Team workspace</span>
          <a href="#overview">Back to top ↑</a>
        </div>
        <svg className="footer-type" viewBox="0 0 1000 222" role="img" aria-label="Strata">
          <g transform="translate(0 4)" fill="none" stroke="currentColor" strokeWidth="19">
            <path d="M185 54C182 -7 22 -4 22 48C22 100 186 65 186 121C186 179 16 178 13 113" />
            <path id="footer-t" d="M202 55H335M244 14V126Q244 157 288 157H334" />
            <path d="M363 167V45M364 107Q364 53 441 53H465" />
            <path
              id="footer-a"
              d="M489 85C498 40 638 38 638 86V165M638 91C637 112 485 83 485 132C485 178 638 164 638 120"
            />
            <use href="#footer-t" x="453" />
            <use href="#footer-a" x="348" />
          </g>
        </svg>
        <div className="footer-base">
          <span>Project planning and release forecasting</span>
          <span>© {year} Strata</span>
        </div>
      </footer>
    </div>
  );
}
