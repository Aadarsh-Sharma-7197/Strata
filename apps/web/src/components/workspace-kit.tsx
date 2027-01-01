"use client";
import { useState, useRef, useEffect, type ReactNode } from "react";
import {
  ArrowRight,
  FolderKanban,
  ListChecks,
  GitPullRequest,
  FileText,
  CalendarDays,
  Search,
  Inbox,
  Network,
  Check,
  MessageCircle,
  Zap,
  Lock,
  Sparkles,
  CloudOff,
  MapPin,
  Blocks,
  ChevronDown,
  CircleCheck,
  type LucideIcon,
} from "lucide-react";

const colors = ["#23e6a4", "#2453d6", "#cbff37", "#421471", "#f7ce29"];
const glyphs = {
  project: Blocks,
  tasks: ListChecks,
  review: GitPullRequest,
  document: FileText,
  meeting: CalendarDays,
  search: Search,
  inbox: Inbox,
  chat: MessageCircle,
  complete: CircleCheck,
  integrations: Zap,
  restricted: Lock,
  plan: Sparkles,
  offline: CloudOff,
  missing: MapPin,
  launch: Check,
  workspace: Network,
};
export type Scene = keyof typeof glyphs;
export function District({ seed, scene = "project" }: { seed: string; scene?: Scene }) {
  const code = Array.from(seed + scene).reduce((n, c) => (31 * n + c.charCodeAt(0)) >>> 0, 7);
  const Glyph = glyphs[scene];
  return (
    <svg className="district" viewBox="0 0 220 120" aria-hidden="true">
      <g fill="none" stroke="currentColor" opacity=".13">
        {Array.from({ length: 13 }, (_, i) => (
          <path key={i} d={`M${i * 20 - 120} 0l240 120M${i * 20} 0l-240 120`} />
        ))}
      </g>
      <path d="M24 69 84 39 170 82 116 109Z" fill="none" stroke="#46615d" strokeDasharray="3 3" />
      {[
        [80, 46],
        [143, 51],
        [40, 78],
        [175, 87],
        [107, 99],
      ].map(([x, y], i) => {
        const size = i === 4 ? 37 : 12 + ((code >> (3 * i)) & 7),
          h = i === 4 ? 32 : 8 + ((code >> (i * 4)) & 15);
        return (
          <g key={i} transform={`translate(${x} ${y})`} fill={colors[(i + code) % 5]}>
            <path
              d={`M-${size} 0l${size} ${size / 2} ${size} -${size / 2}v-${h}l-${size} -${size / 2} -${size} ${size / 2}Z`}
            />
            <path
              fill="#09100e"
              opacity=".22"
              d={`M-${size} 0l${size} ${size / 2} ${size} -${size / 2}v-${h}l-${size} ${size / 2} -${size} -${size / 2}Z`}
            />
            <path
              fill="#09100e"
              opacity=".27"
              d={`M0 ${size / 2}l${size} -${size / 2}v-${h}l-${size} ${size / 2}Z`}
            />
            {i === 4 && (
              <>
                <g transform="translate(0 -32) scale(1 .6) rotate(-36)">
                  <Glyph
                    x={-15}
                    y={-15}
                    size={30}
                    color={[1, 3].includes((i + code) % 5) ? "white" : "#09100e"}
                  />
                </g>
                <path
                  d="M-31 -20l25 12m-25 -4 25 12M6 -9l25 -12"
                  stroke="#fff"
                  strokeWidth="3"
                  opacity=".75"
                />
              </>
            )}
          </g>
        );
      })}
    </svg>
  );
}
export function Quiet({ scene, children }: { scene: Scene; children: ReactNode }) {
  return (
    <div className="quiet">
      <District seed={scene} scene={scene} />
      <div>{children}</div>
    </div>
  );
}
export function Initial({ name }: { name: string }) {
  return (
    <span aria-hidden="true" className="initial" title={name}>
      {name
        .split(/\s+/)
        .slice(0, 2)
        .map((n) => n[0])
        .join("")
        .toUpperCase()}
    </span>
  );
}
export function Shortcut({
  index,
  count,
  label,
  action,
  href,
}: {
  index: number;
  count: number;
  label: string;
  action: string;
  href: string;
}) {
  const Icon = [ListChecks, GitPullRequest, FolderKanban][index]!;
  return (
    <a href={href}>
      <Icon size={22} aria-hidden />
      <span>{label}</span>
      <b>{count}</b>
      <strong>
        {action} <ArrowRight size={15} />
      </strong>
    </a>
  );
}
export function Options({
  label,
  items,
}: {
  label: string;
  items: [string, LucideIcon, () => void][];
}) {
  const host = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    function outside(e: PointerEvent) {
      if (host.current && !host.current.contains(e.target as Node)) host.current.open = false;
    }
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, []);
  return (
    <details
      className="options"
      ref={host}
      onKeyDown={(e) => {
        if (e.key === "Escape" && host.current) {
          host.current.open = false;
          host.current.querySelector("summary")?.focus();
        }
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) e.currentTarget.open = false;
      }}
    >
      <summary aria-label={label} title={label}>
        {label}
        <ChevronDown size={16} />
      </summary>
      <div>
        {items.map(([name, Icon, run]) => (
          <button
            type="button"
            key={name}
            onClick={() => {
              if (host.current) {
                host.current.open = false;
                host.current.querySelector("summary")?.focus();
              }
              run();
            }}
          >
            <Icon size={16} />
            {name}
          </button>
        ))}
      </div>
    </details>
  );
}
export function ChangeMap({
  nodes,
}: {
  nodes: { id: string; name: string; from: string; to: string; owner: string; after: string[] }[];
}) {
  const [id, pick] = useState("");
  const node = nodes.find((n) => n.id === id) ?? nodes[0];
  if (!node) return null;
  const inputs = nodes.filter((n) => node.after.includes(n.id));
  const outputs = nodes.filter((n) => n.after.includes(node.id));
  return (
    <div className="change-map">
      <strong>
        <Network size={16} /> Impact path
      </strong>
      <div>
        {nodes.map((n, i) => (
          <button
            type="button"
            key={n.id}
            aria-pressed={n === node}
            data-related={inputs.includes(n) || outputs.includes(n)}
            onClick={() => pick(n.id)}
          >
            <small>
              {String(i + 1).padStart(2, "0")} · {n.owner}
            </small>
            {n.name}
          </button>
        ))}
      </div>
      <p aria-live="polite">
        <b>{node.name}</b> · Original {node.from} → Expected {node.to}
        {inputs.length > 0 && <span>Depends on {inputs.map((n) => n.name).join(", ")}</span>}
        {outputs.length > 0 && <span>Feeds into {outputs.map((n) => n.name).join(", ")}</span>}
      </p>
    </div>
  );
}
