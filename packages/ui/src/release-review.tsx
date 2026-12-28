"use client";

import React, { useEffect, useState } from "react";
import { useScene } from "./scene";
import type { LayerId } from "@strata/contracts";
import { TabPillGlide } from "./motion";

export interface ReleaseReviewScenario {
  id: string;
  label: string;
  isHypothetical: boolean;
  answerHeadline: string;
  apiDate: string;
  uiDate: string;
  qaDate: string;
  releaseDate: string;
  committedReleaseDate: string;
  bufferConsumed: number;
  bufferTotal: number;
  workingDaysLate: number;
  sourceAuthor: string;
  sourceDate: string;
  sourceQuote: string;
  unchangedNote: string;
}

export interface ReleaseReviewProps {
  platform?:boolean;
  autoPlay?: boolean;
  scenarios: ReleaseReviewScenario[];
  defaultScenarioId?: string;
  initialLayer?: LayerId;
  onScenarioChange?: (scenarioId: string) => void;
  reviewActionLabel?: string;
  onReviewAction?: () => void;
  sourceHref?: string;
  footerDisclosure?: string;
}

const Playback = React.createContext<"play" | "pause" | "static">("pause");
function useFrame(ms: number, count: number, loop = false) {
  const mode = React.useContext(Playback);
  const [frame, set] = useState(0);
  useEffect(() => {
    if (mode !== "play") return;
    const timer = setInterval(
      () =>
        set((i) => {
          if (!loop && i >= count - 2) {
            clearInterval(timer);
            return count - 1;
          }
          return (i + 1) % count;
        }),
      ms,
    );
    return () => clearInterval(timer);
  }, [mode, ms, count, loop]);
  return mode === "static" ? count - 1 : frame;
}

function Mechanism({ index, active, color }: { index: number; active: boolean; color: string }) {
  const block = (x: number, y: number, w: number, h: number, key: number, fill = "#fff") => (
    <g key={key} transform={`translate(${x} ${y})`}>
      <g
        className={active && index !== 0 ? "stack-lift" : ""}
        style={{ animationDelay: key * 0.11 + "s" }}
      >
        <IsoDiamond x={0} y={-h} w={w} h={h} topFill={fill} sideFill={color} />
      </g>
    </g>
  );
  if (index === 0)
    return (
      <>
        <path d="M-68 0 0 40 40 -24Z" stroke="#637f18" strokeDasharray="3 4" fill="none" />
        {block(-68, 0, 28, 3, 0, "#efffa6")}
        {block(0, 40, 28, 3, 1, "#efffa6")}
        {block(40, -24, 28, 3, 2, "#efffa6")}
        <g className={active ? "stack-agent" : ""} transform="translate(40 -24)">
          {block(0, -3, 16, 16, 3)}
        </g>
      </>
    );
  if (index === 1)
    return (
      <>
        {[0, 1, 2].map((j) => (
          <g key={j}>
            {Array.from({ length: j + 2 }, (_, k) =>
              block(-101 + j * 37, 7 + j * 21 - k * 4, 21, 3, j * 5 + k, "#fff9d8"),
            )}
          </g>
        ))}
      </>
    );
  if (index === 2)
    return (
      <>{Array.from({ length: 7 }, (_, j) => block(10 + j * 18, 75 - j * 10, 11, 25 - j * 3, j))}</>
    );
  return (
    <>
      {Array.from({ length: index === 3 ? 11 : 8 }, (_, j) => {
        const x = (j - (index === 3 ? 5 : 3.5)) * 21;
        return block(
          x,
          75 - Math.abs(x) * 0.56,
          index === 3 ? 10 : 14,
          index === 3 ? 10 : 9 + ((j * 13) % 21),
          j,
          index === 3 ? "#eff6ff" : "#e1baff",
        );
      })}
    </>
  );
}
const LAYERS: {
  id: LayerId;
  name: string;
  color: string;
  side: string;
  fg: string;
}[] = [
  { id: "brief", name: "Brief", color: "#CBFF37", side: "#7DA025", fg: "#09100E" },
  {
    id: "evidence",
    name: "Evidence",
    color: "#F7CE29",
    side: "#BC8210",
    fg: "#09100E",
  },
  { id: "work", name: "Work", color: "#23E6A4", side: "#009569", fg: "#09100E" },
  { id: "impact", name: "Impact", color: "#1944b9", side: "#113690", fg: "#FFFFFF" },
  {
    id: "decision",
    name: "Decision",
    color: "#240b41",
    side: "#260943",
    fg: "#FFFFFF",
  },
];

function IsoDiamond({
  x,
  y,
  w,
  h,
  topFill,
  sideFill,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  topFill: string;
  sideFill: string;
}) {
  const b = w * 0.56;
  return (
    <g transform={`translate(${x} ${y})`}>
      <path fill={sideFill} d={`M-${w} 0v${h}l${w} ${b}v-${h}Z`} />
      <path fill={sideFill} d={`M${w} 0v${h}l-${w} ${b}v-${h}Z`} />
      <path fill="#000" opacity={0.23} d={`M${w} 0v${h}l-${w} ${b}v-${h}Z`} />
      <path
        fill={topFill}
        stroke="#FFFFFF"
        strokeWidth={1.3}
        d={`M-${w} 0 0 -${b} ${w} 0 0 ${b}Z`}
      />
    </g>
  );
}

/**
 * Layer 01 · Brief — Step-by-step agent loop (PLAN / CHECK / OPEN)
 * Matches reference recording 00:20 (`AGENT LOOP · TURN 02`).
 */
function BriefTerminal({ scenario }: { scenario: ReleaseReviewScenario }) {
  const step = useFrame(1400, 3, true);

  const rows: { tag: string; text: string }[] = [
    { tag: "PLAN", text: "Target Fri Mar 12 · keep mobile Safari in regression" },
    { tag: "MATCH", text: "Reused existing checkout ticket GC-103" },
    {
      tag: "OPEN",
      text: `Rollback owner unresolved · ${scenario.isHypothetical ? "what-if" : "awaiting review"}`,
    },
  ];

  return (
    <div>
      <div className="flex items-center justify-between pb-3 font-mono text-[11px] uppercase tracking-[0.045em]">
        <span className="text-brief">BRIEF LOOP</span>
        <span className="tabular-nums text-[#8FA197]">STEP 0{step + 1}</span>
      </div>
      <div className="divide-y divide-[#25312C] border-t border-[#25312C]">
        {rows.map((row, idx) => {
          const active = idx === step;
          return (
            <div
              key={row.tag}
              className="flex items-center gap-3 px-2.5 py-3 transition-colors duration-200"
              style={{
                backgroundColor: active ? "rgba(203,255,55,0.14)" : "transparent",
                borderLeft: active ? "3px solid #CBFF37" : "3px solid transparent",
              }}
            >
              <span
                className="w-12 shrink-0 font-mono text-[11px] uppercase tracking-[0.05em]"
                style={{ color: active ? "#CBFF37" : "#7E9086" }}
              >
                {row.tag}
              </span>
              <span
                className="font-mono text-[13px] transition-colors duration-200"
                style={{ color: active ? "#FFFFFF" : "#A9B8B0" }}
              >
                {row.text}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Layer 02 · Evidence — Animated 2-row square unit grid filling left-to-right (0% → 71%)
 * Matches reference recording 00:22–00:26 (`CONTEXT WINDOW`).
 */
function EvidenceTerminal({ scenario }: { scenario: ReleaseReviewScenario }) {
  const totalSlots = 34; // 2 rows × 17
  const targetFilled = scenario.isHypothetical ? 20 : 24;
  const filled = useFrame(176, targetFilled + 1);

  const pct = Math.round((filled / totalSlots) * 100);
  const slotColor = (idx: number) => {
    if (idx >= filled) return "#1B2521";
    if (idx < 4) return "#CBFF37"; // report
    if (idx < 10) return "#23E6A4"; // tasks
    if (idx < 18) return "#2453D6"; // deps
    return "#F7CE29"; // docs/notes
  };

  return (
    <div>
      <div className="flex items-center justify-between pb-3 font-mono text-[11px] uppercase tracking-[0.045em]">
        <span className="text-evidence">EVIDENCE WINDOW</span>
        <span className="tabular-nums text-[#8FA197]">
          <strong className="text-white">{pct}%</strong> · {filled} / {totalSlots}
        </span>
      </div>
      <div
        className="grid gap-1 border-t border-[#25312C] pt-4"
        style={{ gridTemplateColumns: "repeat(17, minmax(0, 1fr))" }}
        aria-label={`${pct}% evidence coverage (${filled} of ${totalSlots} source units)`}
      >
        {Array.from({ length: totalSlots }).map((_, i) => (
          <span
            key={i}
            className="block aspect-square w-full transition-colors duration-150"
            style={{
              backgroundColor: slotColor(i),
              transform: i < filled ? "scale(1)" : "scale(0.92)",
              transitionTimingFunction: "cubic-bezier(0.2, 0.8, 0.2, 1)",
            }}
          />
        ))}
      </div>
      <div className="mt-4 flex flex-wrap gap-3 font-mono text-[10px] uppercase tracking-[0.04em] text-[#9FB0A7]">
        <span className="inline-flex items-center gap-1.5">
          <i className="h-2 w-2 bg-brief" />
          Report
        </span>
        <span className="inline-flex items-center gap-1.5">
          <i className="h-2 w-2 bg-work" />
          Tasks
        </span>
        <span className="inline-flex items-center gap-1.5">
          <i className="h-2 w-2 bg-impact" />
          Deps
        </span>
        <span className="inline-flex items-center gap-1.5">
          <i className="h-2 w-2 bg-evidence" />
          Notes
        </span>
      </div>
    </div>
  );
}

/**
 * Layer 03 · Work — Segmented vertical tick bars streaming with live counts
 * Matches reference recording 00:28–00:32 (`POST /v1/MESSAGES · STREAMING`).
 */
function WorkTerminal({ scenario }: { scenario: ReleaseReviewScenario }) {
  const tick = useFrame(180, 21);

  const bars: { label: string; value: string; target: number; color: string }[] = [
    {
      label: "API · MINA",
      value: scenario.apiDate,
      target: scenario.isHypothetical ? 15 : 18,
      color: "#F7CE29",
    },
    { label: "UI · JON", value: scenario.uiDate, target: 11, color: "#23E6A4" },
    {
      label: "QA · PRI",
      value: scenario.qaDate,
      target: scenario.isHypothetical ? 11 : 14,
      color: "#CBFF37",
    },
  ];

  return (
    <div>
      <div className="flex items-center justify-between pb-3 font-mono text-[11px] uppercase tracking-[0.045em]">
        <span className="text-work">CRITICAL PATH</span>
        <span className="text-[#8FA197]">{tick < 20 ? "STREAMING" : "COMPUTED"}</span>
      </div>
      <div className="space-y-4 border-t border-[#25312C] pt-4">
        {bars.map((bar) => {
          const litCount = Math.min(bar.target, Math.round((tick / 20) * bar.target));
          return (
            <div
              key={bar.label}
              className="grid grid-cols-[1fr_auto] sm:grid-cols-[92px_1fr_auto] items-center gap-2"
            >
              <span className="font-mono text-[11px] uppercase text-[#C7D3CC]">{bar.label}</span>
              <div
                className="col-span-2 row-start-2 grid sm:col-span-1 sm:row-auto gap-[3px]"
                style={{ gridTemplateColumns: "repeat(20, minmax(0, 1fr))" }}
              >
                {Array.from({ length: 20 }).map((_, i) => (
                  <span
                    key={i}
                    className="h-4 transition-colors duration-100"
                    style={{ backgroundColor: i < litCount ? bar.color : "#1B2521" }}
                  />
                ))}
              </div>
              <strong className="min-w-[68px] text-right font-mono text-[12px] tabular-nums text-white">
                {bar.value}
              </strong>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Layer 04 · Impact — Token-by-token cascade with blinking lime block cursor
 * Matches reference recording 00:34–00:40 (`INFERENCE · STEP 07`).
 */
function ImpactTerminal({ scenario }: { scenario: ReleaseReviewScenario }) {
  const tokens = scenario.isHypothetical
    ? [
        "API",
        scenario.apiDate,
        "→",
        "UI",
        scenario.uiDate,
        "→",
        "QA",
        scenario.releaseDate,
        "·",
        String(scenario.bufferTotal - scenario.bufferConsumed),
        "BUF",
      ]
    : [
        "API",
        scenario.apiDate,
        "→",
        "UI",
        scenario.uiDate,
        "→",
        "QA",
        scenario.releaseDate,
        "·",
        scenario.workingDaysLate > 0 ? `+${scenario.workingDaysLate}d` : "0d",
        scenario.workingDaysLate > 0 ? "LATE" : "ON TIME",
      ];
  const visibleCount = 1 + useFrame(340, tokens.length);

  return (
    <div>
      <div className="flex items-center justify-between pb-2.5 font-mono text-[11px] uppercase tracking-[0.045em]">
        <span className="text-brief">IMPACT TRACE</span>
        <span className="tabular-nums text-[#8FA197]">
          STEP {String(visibleCount).padStart(2, "0")} / {tokens.length}
        </span>
      </div>

      {/* Prompt / Source line */}
      <div className="mb-3 border border-[#2C3B34] bg-[#101815] px-3 py-2 font-mono text-[12px] text-[#E3ECE6]">
        {scenario.isHypothetical
          ? `What if handoff moves to ${scenario.apiDate}?`
          : `Why did release forecast move to ${scenario.releaseDate}?`}
      </div>

      {/* Token cascade + blinking lime cursor */}
      <div className="flex min-h-[76px] flex-wrap items-start gap-1.5 border-t border-[#25312C] pt-3">
        {tokens.slice(0, visibleCount).map((tok, i) => {
          const isLate = tok === "+1d" || tok === "LATE";
          const isZero = tok === "0" || tok === "BUFFER";
          return (
            <div
              key={`${i}-${tok}`}
              className="flex flex-col items-center"
              style={{ animation: "strata-token-in 180ms cubic-bezier(0.2,0.8,0.2,1) both" }}
            >
              <span
                className="px-2 py-1 font-mono text-[12px] font-medium"
                style={{
                  backgroundColor: isLate
                    ? "#942D18"
                    : isZero
                      ? "#F7CE29"
                      : i === visibleCount - 1
                        ? "#CBFF37"
                        : "#25312C",
                  color: isLate
                    ? "#FFFFFF"
                    : isZero || i === visibleCount - 1
                      ? "#09100E"
                      : "#E7EFEA",
                }}
              >
                {tok}
              </span>
              <span className="mt-1 font-mono text-[9px] tabular-nums text-[#6F8278]">
                {String(i).padStart(2, "0")}
              </span>
            </div>
          );
        })}
        <span
          aria-hidden="true"
          className="mt-0.5 inline-block h-[26px] w-[10px] bg-brief"
          style={{ animation: "strata-cursor-blink 900ms steps(1) infinite" }}
        />
      </div>

      {/* Quantitative buffer blocks underneath */}
      <div
        className="mt-3 flex gap-1.5"
        role="img"
        aria-label={`${scenario.bufferConsumed} working days of buffer consumed${
          scenario.workingDaysLate > 0 ? `, plus ${scenario.workingDaysLate} working day late` : ""
        }`}
      >
        {Array.from({ length: scenario.bufferConsumed }).map((_, idx) => (
          <span
            key={idx}
            className="h-3.5 flex-1 origin-left bg-brief"
            style={{
              animation: `strata-reveal-x 280ms cubic-bezier(0.2,0.8,0.2,1) ${idx * 60}ms both`,
            }}
          />
        ))}
        {Array.from({ length: scenario.workingDaysLate }).map((_, idx) => (
          <span
            key={`late-${idx}`}
            className="strata-hatch h-3.5 flex-1 origin-left"
            style={{
              animation: `strata-reveal-x 280ms cubic-bezier(0.2,0.8,0.2,1) ${(scenario.bufferConsumed + idx) * 60}ms both`,
            }}
          />
        ))}
      </div>
    </div>
  );
}

/**
 * Layer 05 · Decision — Numeric diff matrix with highlighted changed cells
 * Matches reference recording 00:42 (`WEIGHTS` matrix row).
 */
function DecisionTerminal({ scenario }: { scenario: ReleaseReviewScenario }) {
  const pulseIdx = useFrame(900, 4, true);

  const cells = [
    { key: "API", from: "Baseline", to: scenario.apiDate, changed: true },
    { key: "UI", from: "Baseline", to: scenario.uiDate, changed: true },
    { key: "QA", from: "Baseline", to: scenario.qaDate, changed: true },
    {
      key: "REL",
      from: scenario.committedReleaseDate,
      to: scenario.releaseDate,
      changed: scenario.releaseDate !== scenario.committedReleaseDate,
    },
    { key: "COPY", from: "Independent", to: "Unchanged", changed: false },
    { key: "NOTE", from: "Independent", to: "Unchanged", changed: false },
  ];

  return (
    <div>
      <div className="flex items-center justify-between pb-3 font-mono text-[11px] uppercase tracking-[0.045em]">
        <span className="text-brief">DIFF MATRIX</span>
        <span className="text-[#8FA197]">
          {scenario.isHypothetical ? "SCENARIO ONLY" : "4 CHANGES · APPROVAL REQ"}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2 border-t border-[#25312C] pt-4 sm:grid-cols-3">
        {cells.map((c, idx) => {
          const highlighted = c.changed && idx === pulseIdx;
          return (
            <div
              key={c.key}
              className="border p-2.5 font-mono transition-colors duration-200"
              style={{
                borderColor: highlighted ? "#CBFF37" : c.changed ? "#7E48C6" : "#2A3631",
                backgroundColor: highlighted
                  ? "rgba(203,255,55,0.12)"
                  : c.changed
                    ? "rgba(126,72,198,0.18)"
                    : "#111916",
              }}
            >
              <div className="flex items-center justify-between text-[10px] uppercase text-[#9FB0A7]">
                <span>{c.key}</span>
                <span>{c.changed ? "Δ" : "OK"}</span>
              </div>
              <div className="mt-1 text-[11px] tabular-nums text-[#7F9187] line-through">
                {c.changed ? c.from : ""}
              </div>
              <div
                className="text-[13px] font-medium tabular-nums"
                style={{ color: highlighted ? "#CBFF37" : c.changed ? "#FFFFFF" : "#A9B8B0" }}
              >
                {c.to}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Strata's signature five-layer interactive visualization (05-reference.md & 06-motion.md).
 * One shared selection state drives SVG plates, horizontal HTML labels, detail panel, chart & links.
 */
export function ReleaseReview({
  scenarios,
  defaultScenarioId,
  platform=false,
  autoPlay = false,
  initialLayer = "impact",
  onScenarioChange,
  reviewActionLabel,
  onReviewAction,
  sourceHref,
  footerDisclosure = "Illustrative scenario. Committed baseline dates remain unchanged until approved.",
}: ReleaseReviewProps) {
  const [selectedLayer, setSelectedLayer] = useState<LayerId>(initialLayer);
  const [scenarioId, setScenarioId] = useState<string>(
    defaultScenarioId ?? scenarios[0]?.id ?? "reported",
  );
  const scene = useScene();
  const [manual, hold] = useState(false);
  const [hover, point] = useState(false);
  const scenario = scenarios.find((s) => s.id === scenarioId) ?? scenarios[0]!;
  const layerIndex = LAYERS.findIndex((l) => l.id === selectedLayer);
  const activeLayer = LAYERS[layerIndex] ?? LAYERS[3]!;
  const [requested, request] = useState(autoPlay);
  const cycling = requested && !manual && !scene.reduced && !scene.paused;
  const preview = (id: LayerId) => {
    if (cycling) {
      point(true);
      setSelectedLayer(id);
    }
  };
  const selectLayer = (id: LayerId) => {
    hold(true);
    setSelectedLayer(id);
  };
  const handleScenarioChange = (id: string) => {
    hold(true);
    setScenarioId(id);
    onScenarioChange?.(id);
  };
  const toggle = () => {
    if (cycling) {
      scene.pause(true);
    } else {
      request(true);
      hold(false);
      point(false);
      scene.pause(false);
    }
  };

  const panelMeta: Record<LayerId, { title: string; desc: string; note: string }> = {
    brief: {
      title: "The launch brief",
      desc: "Ship guest checkout for the partner campaign. Keep mobile Safari in regression.",
      note: scenario.unchangedNote,
    },
    evidence: {
      title: "The handoff changed",
      desc: `“${scenario.sourceQuote}”`,
      note: scenario.isHypothetical
        ? "Hypothetical preview active. The original report still says Tuesday, March 9."
        : "An estimate changes the forecast without altering the approved baseline.",
    },
    work: {
      title: "The critical path",
      desc: "Work starts on the next working day after handoff. Release can happen on the final QA day.",
      note: "Marketing copy stays on March 5. Rollback notes stay on March 9.",
    },
    impact: {
      title: "Release impact",
      desc: scenario.isHypothetical
        ? "An earlier handoff uses all three days of buffer. Any further delay puts Friday at risk."
        : `Testing finishes ${scenario.qaDate}. Expected completion is ${scenario.releaseDate}.`,
      note: scenario.isHypothetical
        ? "Three lime blocks represent consumed buffer days. This date is unconfirmed."
        : `The project uses ${scenario.bufferConsumed} of ${scenario.bufferTotal} spare days. Working days late: ${scenario.workingDaysLate}.`,
    },
    decision: {
      title: "Review the decision",
      desc: "Authorized leads can keep the current target or review the exact proposed date changes.",
      note: scenario.isHypothetical
        ? "Confirm the earlier handoff with Mina before proposing any edits."
        : "Four dates would change. Explicit lead approval is required.",
    },
  };

  const labels=["AI Intelligence","Knowledge & documents","Team collaboration","Projects & tasks","Workspace & members"];
const current=platform?{title:labels[layerIndex],desc:[
"Review suggested tasks before adding them to a project.",
"Keep your notes, decisions and meeting follow-ups searchable.",
"Link a conversation to a task so the next person has the context.",
"Connect tasks in the order they need to happen and check dates.",
"Invite teammates. Only an owner or admin can approve a schedule change."
][layerIndex],note:"Example · Guest checkout. These illustrations use sample data."}:panelMeta[selectedLayer];

  return (
    <section
      aria-label="Release review"
      className="w-full"
      onKeyDown={(e) => {
        if (e.key === "Escape") scene.pause(true);
      }}
    >
      {!platform&&<>
      <div className="grid grid-cols-1 items-end gap-6 pb-6 lg:grid-cols-[2.4fr_1fr]">
        <div>
          <span className="strata-label-pill">
            {scenario.isHypothetical
              ? "Hypothetical scenario · No writes"
              : "Release review · Mar 2027"}
          </span>
          <h2 className="mt-3 font-sans text-[clamp(36px,5.2vw,76px)] font-normal leading-[1.02] tracking-[-0.055em] text-ink">
            Can we ship Friday?
            <br />
            <span className="text-[#58645E]">{scenario.answerHeadline}</span>
          </h2>
        </div>
        <p className="max-w-[420px] border-rule text-[15px] leading-relaxed text-ink/85 lg:border-l lg:pl-5">
          {scenario.sourceAuthor} reported a delay in the partner sandbox. Select a layer to trace
          its impact, or compare an earlier API handoff.
          {sourceHref ? (
            <>
              {" "}
              <a href={sourceHref} className="underline underline-offset-4 hover:text-impact">
                View source thread
              </a>
            </>
          ) : null}
        </p>
      </div>

      </>}
      <div className="flex flex-wrap items-center justify-between gap-3 border-y border-rule py-3">
        {platform?<span className="text-sm">Select a layer to explore</span>:<div className="flex flex-wrap items-center gap-3">
          <span className="font-mono text-[12px] uppercase tracking-[0.045em] text-muted">
            API handoff
          </span>
          <TabPillGlide
            ariaLabel="API handoff scenario"
            value={scenarioId}
            onChange={handleScenarioChange}
            items={scenarios.map((s) => ({ value: s.id, label: s.label }))}
          />
        </div>}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            hidden={scene.reduced}
            style={scene.reduced ? { display: "none" } : undefined}
            onClick={toggle}
            className="inline-flex min-h-[42px] items-center gap-2 border border-rule bg-paper px-3.5 font-mono text-[12px] uppercase tracking-[0.04em] text-ink hover:bg-[#EEF3EC]"
          >
            {cycling ? "Pause tour" : "Play tour ↗"}
          </button>
          {!platform&&reviewActionLabel && onReviewAction ? (
            <button
              type="button"
              onClick={onReviewAction}
              className="inline-flex min-h-[42px] items-center gap-2 border border-ink bg-ink px-4 font-sans text-[14px] font-medium text-white hover:bg-[#1C2623]"
            >
              {reviewActionLabel}
            </button>
          ) : null}
        </div>
      </div>

      {/* 43/57 signature split */}
      <Playback.Provider
        value={scene.reduced || scene.paused ? "static" : scene.running ? "play" : "pause"}
      >
        <div
          ref={scene.ref}
          data-still={!scene.running}
          className="scene my-7 grid grid-cols-1 items-center gap-6 lg:grid-cols-[minmax(0,43fr)_minmax(0,57fr)]"
        >
          {/* Left: Isometric five-layer stack */}
          <div className="relative mx-auto w-full max-w-[600px]">
            <div
              className="relative w-full lg:aspect-[550/422]"
              onPointerLeave={() => point(false)}
            >
              <svg
                viewBox="0 0 550 422"
                aria-hidden="true"
                className="block h-[210px] w-full overflow-visible lg:h-full"
              >
                {[...LAYERS].reverse().map((layer) => {
                  const i = LAYERS.findIndex((l) => l.id === layer.id);
                  const y = 88 + 59 * i;
                  const active = layer.id === selectedLayer;
                  return (
                    <g key={layer.id}>
                      <path
                        d={`M117 ${y + 6}h${active ? 74 : 43}`}
                        stroke={active ? "#111" : "#c3cdc6"}
                        className="hidden lg:block"
                      />
                      <g
                        className="stack-sheet"
                        data-active={active}
                        onPointerEnter={(e) => {
                          if (e.pointerType === "mouse") preview(layer.id);
                        }}
                        onClick={() => selectLayer(layer.id)}
                        style={{ transform: active ? "translateX(31px)" : "translateX(0px)" }}
                      >
                        <IsoDiamond
                          x={319}
                          y={y}
                          w={159}
                          h={13}
                          topFill={i === 4 ? "#892ce6" : i === 3 ? "#346aff" : layer.color}
                          sideFill={layer.side}
                        />
                        <g transform={`translate(319 ${y})`}>
                          <path
                            d="M-150 0 0 -84 150 0 0 84Z"
                            fill="none"
                            stroke="#000"
                            opacity=".14"
                          />
                          <Mechanism
                            index={i}
                            active={active}
                            color={i === 4 ? "#873bd3" : layer.side}
                          />
                        </g>
                      </g>
                    </g>
                  );
                })}
              </svg>

              {/* Aligned horizontal labels on desktop; wrapping grid on mobile */}
              <div
                role="group"
                aria-label="Review layer"
                className="layer-keys mt-3 grid grid-cols-3 gap-1.5 sm:grid-cols-5 lg:pointer-events-none lg:absolute lg:inset-y-0 lg:left-0 lg:mt-0 lg:block lg:w-[27%]"
              >
                {LAYERS.map((layer, i) => {
                  const active = layer.id === selectedLayer;
                  const topPct = ((88 + 59 * i) / 4.22).toFixed(2);
                  return (
                    <button
                      key={layer.id}
                      type="button"
                      aria-pressed={active}
                      onPointerEnter={(e) => {
                        if (e.pointerType === "mouse") preview(layer.id);
                      }}
                      onClick={() => selectLayer(layer.id)}
                      style={{ top: `${topPct}%` }}
                      className={`pointer-events-auto flex min-h-[44px] items-center gap-2 px-2.5 py-1.5 text-left font-sans text-[13px] transition-colors duration-150 lg:absolute lg:left-0 lg:min-h-0 lg:-translate-y-1/2 lg:whitespace-nowrap lg:text-[16px] ${
                        active ? "bg-ink text-white" : "bg-transparent text-ink hover:bg-[#EEF3EC]"
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className="inline-block h-2 w-2 shrink-0"
                        style={{ backgroundColor: active ? "#CBFF37" : layer.color }}
                      />
                      <span>{platform?["AI","Docs","Chat","Tasks","Team"][i]:layer.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right: Synchronized detail panel with UNIQUE animated terminal per layer */}
          <article
            aria-live={cycling ? "off" : "polite"}
            aria-atomic="true"
            style={{
              transition: "background-color 240ms ease,color 180ms",
              backgroundColor: activeLayer.color,
              color: activeLayer.fg,
            }}
            className="relative overflow-hidden p-5 sm:p-8"
          >
            {cycling ? (
              <div
                key={selectedLayer}
                onAnimationEnd={() => {
                  if (cycling && !hover && scene.running)
                    setSelectedLayer(LAYERS[(layerIndex + 1) % 5]!.id);
                }}
                aria-hidden="true"
                className="absolute left-0 top-0 h-[3px] w-full origin-left"
                style={{
                  backgroundColor: activeLayer.fg,
                  animation: "strata-reveal-x 5600ms linear both",
                  animationPlayState: hover ? "paused" : "running",
                }}
              />
            ) : null}

            <div
              key={`${selectedLayer}-${scenarioId}`}
              style={{ animation: "strata-enter-up 240ms cubic-bezier(0.2,0.8,0.2,1) both" }}
            >
              <span className="font-mono text-[12px] uppercase tracking-[0.045em] opacity-90">
                0{layerIndex + 1} / 05 · {platform?"Explore":activeLayer.name}
              </span>
              <h3 className="mt-2 font-sans text-[clamp(28px,3.1vw,48px)] font-normal leading-[1.06] tracking-[-0.045em]">
                {current.title}
              </h3>
              <p className="mt-2 min-h-[2.8em] max-w-[60ch] text-[15px] leading-relaxed opacity-95">
                {current.desc}
              </p>

              {/* Dark terminal inset with layer-specific live animation */}
              <div className="my-4 min-h-[345px] sm:min-h-[260px] bg-ink p-4 text-paper sm:p-5">
                {selectedLayer === "brief" && <BriefTerminal scenario={scenario} />}
                {selectedLayer === "evidence" && <EvidenceTerminal scenario={scenario} />}
                {selectedLayer === "work" && <WorkTerminal scenario={scenario} />}
                {selectedLayer === "impact" && <ImpactTerminal scenario={scenario} />}
                {selectedLayer === "decision" && <DecisionTerminal scenario={scenario} />}
              </div>

              <p className="min-h-[3em] text-[14px] leading-relaxed opacity-95">{current.note}</p>
            </div>
          </article>
        </div>
      </Playback.Provider>

      {!platform&&<footer className="flex flex-col justify-between gap-2 border-t border-rule pt-4 text-[13px] text-muted sm:flex-row sm:items-center">
        <span>{footerDisclosure}</span>
        <span className="font-mono text-[11px] uppercase tracking-[0.045em]">
          America/New_York · Mon–Fri
        </span>
      </footer>}
    </section>
  );
}
