"use client";

import React, { useCallback, useEffect, useLayoutEffect, useState } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2, HelpCircle, Play, RotateCcw, Sparkles, X } from "lucide-react";

export interface TourStep {
  id: string;
  chapter: string;
  accent: string;
  title: string;
  description: string;
  selector: string; // matches [data-tour="..."]
  actionHint?: string;
  navigateView?: string;
}

export const WORKSPACE_TOUR_STEPS: TourStep[] = [
  {
    id: "workspace-switcher",
    chapter: "01 · Workspace",
    accent: "#7117CF",
    title: "Switch or create workspaces",
    description:
      "Each workspace holds one team's projects, members, chats, and history. Use this menu anytime to switch teams or start a new space.",
    selector: '[data-tour="workspace-switcher"]',
    actionHint: "Click anytime to switch workspaces",
  },
  {
    id: "sidebar-nav",
    chapter: "02 · Navigation",
    accent: "#20E8A2",
    title: "Organized around what you do",
    description:
      "Open the workspace menu to find your tasks and calendar. Under Team, open Projects to see the board and follow dependencies.",
    selector: '[data-tour="sidebar-nav"]',
  },
  {
    id: "quick-actions",
    chapter: "03 · Create",
    accent: "#3869FA",
    title: "Create projects and tasks fast",
    description:
      "Choose Create project. Start with a launch template or write a brief, then review the proposed tasks and dates before saving.",
    selector: '[data-tour="quick-actions"]',
    actionHint: "Try creating a task once you finish this tour",
  },
  {
    id: "global-search",
    chapter: "04 · Search",
    accent: "#FFCC21",
    title: "Find anything with Ctrl / ⌘ K",
    description:
      "Search projects, tasks, conversations, decisions, and meeting notes from one bar. Ask why a deadline moved to jump straight to the source.",
    selector: '[data-tour="global-search"]',
    actionHint: "Shortcut: Ctrl + K (or ⌘ K on Mac)",
  },
  {
    id: "ai-nav",
    chapter: "05 · Intelligence",
    accent: "#C4FF32",
    title: "AI assistant & human approvals",
    description:
      "Link a task in Team chat and write “Delayed by two days”. Open Approvals to compare the proposed dates. An owner or admin decides whether to apply them.",
    selector: '[data-tour="nav-approvals"]',
  },
  {
    id: "help-trigger",
    chapter: "06 · Learning",
    accent: "#20E8A2",
    title: "Help & replay anytime",
    description:
      "Open Help & Guides whenever you need shortcuts, plain-English answers, or to replay this walkthrough.",
    selector: '[data-tour="help-trigger"]',
    actionHint: "Shortcut: press ? anytime",
  },
];

interface Rect {
  top: number;
  left: number;
  width: number;
  height: number;
}

export function WorkspaceSpotlightTour({
  open,
  workspaceId,
  onClose,
  onComplete,
  onNavigate,
}: {
  open: boolean;
  workspaceId: string;
  onClose: () => void;
  onComplete: () => void;
  onNavigate?: (view: string) => void;
}) {
  const [stepIdx, setStepIdx] = useState(0);
  const [rect, setRect] = useState<Rect | null>(null);
  const [done, setDone] = useState(false);

  const panel=React.useRef<HTMLDivElement>(null);
  useEffect(()=>{
    if(!open)return;
    const previous=document.activeElement;
    const root=panel.current;
    const siblings=Array.from(root?.parentElement?.children??[]).filter((el):el is HTMLElement=>el instanceof HTMLElement&&el!==root&&!el.inert);
    siblings.forEach(el=>el.inert=true);
    root?.focus({preventScroll:true});
    return ()=>{siblings.forEach(el=>el.inert=false);if(previous instanceof HTMLElement)previous.focus({preventScroll:true})};
  },[open]);
  const step = WORKSPACE_TOUR_STEPS[stepIdx] ?? WORKSPACE_TOUR_STEPS[0]!;

  // Resume from localStorage for this workspace
  useEffect(() => {
    if (!open) return;
    setDone(false);
    try {
      const saved = Number(localStorage.getItem(`strata-tour-step-${workspaceId}`));
      if (!Number.isNaN(saved) && saved >= 0 && saved < WORKSPACE_TOUR_STEPS.length) {
        setStepIdx(saved);
      } else {
        setStepIdx(0);
      }
    } catch {
      setStepIdx(0);
    }
  }, [open, workspaceId]);

  const target=useCallback(()=>{
    const node=document.querySelector<HTMLElement>(step.selector);
    return node?.getClientRects().length ? node : document.querySelector<HTMLElement>('[data-tour="menu"]');
  },[step.selector]);
  const measure = useCallback(() => {
    if (!open || done) return;
    const el = target();
    if (!el) {
      setRect(null);
      return;
    }
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) {
      setRect(null);
      return;
    }
    const pad = 8;
    setRect({
      top: Math.max(4, r.top - pad),
      left: Math.max(4, r.left - pad),
      width: Math.min(window.innerWidth - 8, r.width + pad * 2),
      height: Math.min(window.innerHeight - 8, r.height + pad * 2),
    });
  }, [open, done, target]);

  useLayoutEffect(() => {
    if (!open || done) return;
    if (step.navigateView && onNavigate) onNavigate(step.navigateView);
    const el = target();
    if (el) {
      el.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "auto" });
    }
    measure();
    const t = window.setTimeout(measure, 120);
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [open, done, step, measure, onNavigate,target]);

  // Save progress
  useEffect(() => {
    if (!open || done) return;
    try {
      localStorage.setItem(`strata-tour-step-${workspaceId}`, String(stepIdx));
    } catch {
      // ignore storage quota errors
    }
  }, [open, done, stepIdx, workspaceId]);

  // Keyboard shortcuts
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      } else if (!done && e.key === "ArrowRight") {
        if (stepIdx < WORKSPACE_TOUR_STEPS.length - 1) setStepIdx((i) => i + 1);
        else finish();
      } else if (!done && e.key === "ArrowLeft") {
        if (stepIdx > 0) setStepIdx((i) => i - 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const finish = () => {
    setDone(true);
    try {
      localStorage.setItem(`strata-tour-done-${workspaceId}`, "1");
      localStorage.removeItem(`strata-tour-step-${workspaceId}`);
    } catch {
      // ignore
    }
    onComplete();
  };

  if (!open) return null;

  // Smart tooltip placement (never clips offscreen)
  const tooltipStyle: React.CSSProperties = (() => {
    if (typeof window === "undefined" || !rect || window.innerWidth < 768) {
      return {
        position: "fixed",
        left: 16,
        right: 16,
        bottom: 16,
        maxWidth: "none",
      };
    }
    const width = 360;
    if(rect.left + rect.width + width + 32 < window.innerWidth && rect.height>100)
      return {position:"fixed",top:Math.max(16,Math.min(rect.top,window.innerHeight-370)),left:rect.left+rect.width+16,width};
    const preferBelow = rect.top + rect.height + 350 < window.innerHeight;
    const top = preferBelow
      ? Math.min(Math.max(16,window.innerHeight - 350), rect.top + rect.height + 14)
      : Math.max(16, rect.top - 350);
    const left = Math.min(
      window.innerWidth - width - 16,
      Math.max(16, rect.left + rect.width > window.innerWidth - 20 ? rect.left + rect.width - width : rect.left),
    );
    return { position: "fixed", top, left, width };
  })();

  const progressPct = done ? 100 : Math.round(((stepIdx + 1) / WORKSPACE_TOUR_STEPS.length) * 100);

  return (
    <div
      ref={panel} data-workspace-tour="" tabIndex={-1}
      onKeyDown={e=>{
        if(e.key!=="Tab")return;
        const items=Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>("button:not(:disabled)"));
        const first=items[0],last=items.at(-1);
        if(e.target===e.currentTarget||(e.shiftKey?e.target===first:e.target===last)){
          e.preventDefault();(e.shiftKey?last:first)?.focus()
        }
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Interactive workspace tour"
      className="fixed inset-0 z-[80]"
    >
      {/* Dimmed backdrop with smooth SVG spotlight cutout */}
      <svg
        className="pointer-events-auto fixed inset-0 h-full w-full"
        onClick={onClose}
        aria-hidden="true"
      >
        <defs>
          <mask id="strata-tour-mask">
            <rect width="100%" height="100%" fill="white" />
            {rect && !done ? (
              <rect
                x={rect.left}
                y={rect.top}
                width={rect.width}
                height={rect.height}
                rx={2}
                fill="black"
                style={{
                  transition: "all 320ms cubic-bezier(0.22, 1, 0.36, 1)",
                }}
              />
            ) : null}
          </mask>
        </defs>
        <rect
          width="100%"
          height="100%"
          fill="rgba(7, 15, 12, 0.5)"
          mask="url(#strata-tour-mask)"
        />
      </svg>

      {/* Crisp spotlight border ring */}
      {rect && !done ? (
        <div
          aria-hidden="true"
          style={{
            position: "fixed",
            top: rect.top,
            left: rect.left,
            width: rect.width,
            height: rect.height,
            border: `2px solid ${step.accent}`,
            transition: "all 320ms cubic-bezier(0.22, 1, 0.36, 1)",
            pointerEvents: "none",
          }}
        />
      ) : null}

      {/* Explanation / Completion Card */}
      <div
        style={done ? { position: "fixed", top: "50%", left: "50%", transform: "translate(-50%, -50%)", width: "min(440px, calc(100vw - 32px))" } : tooltipStyle}
        aria-live="polite" className="tour-panel z-[81] border border-[#09100E] bg-[#FBFCFA] text-[#09100E] shadow-xl"
      >
        {/* Animated top progress bar */}
        <div className="h-[3px] w-full bg-[#D6DFD9]">
          <div
            className="h-full origin-left"
            style={{
              width: `${progressPct}%`,
              backgroundColor: done ? "#20E8A2" : step.accent,
              transition: "width 300ms cubic-bezier(0.22, 1, 0.36, 1)",
            }}
          />
        </div>

        <div className="p-5">
          {done ? (
            <div className="space-y-3">
              <div className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.045em] text-[#009569]">
                <CheckCircle2 className="h-4 w-4" />
                Tour complete
              </div>
              <h2 className="text-[24px] font-normal tracking-[-0.03em]">You&apos;re ready to go.</h2>
              <p className="text-[14px] leading-relaxed text-[#58645E]">
                Project → Task → Update → Risk check → Human approval → History. Everything stays connected in one workspace.
              </p>
              <div className="flex flex-wrap gap-2 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="inline-flex min-h-[40px] items-center bg-[#09100E] px-4 text-[13px] font-medium text-white hover:bg-[#1C2623]"
                >
                  Back to workspace
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDone(false);
                    setStepIdx(0);
                  }}
                  className="inline-flex min-h-[40px] items-center gap-1.5 border border-[#65746B] px-3.5 text-[13px] text-[#09100E] hover:bg-[#EEF3EC]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Replay
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.05em] text-[#58645E]">
                  <span className="inline-block h-2 w-2" style={{ backgroundColor: step.accent }} />
                  {step.chapter} · {String(stepIdx + 1).padStart(2, "0")} / {String(WORKSPACE_TOUR_STEPS.length).padStart(2, "0")}
                </span>
                <button
                  type="button"
                  aria-label="Close tour"
                  onClick={onClose}
                  className="inline-flex h-7 w-7 items-center justify-center text-[#58645E] hover:text-[#09100E]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <h2 className="text-[19px] font-medium leading-snug tracking-[-0.02em]">
                {step.title}
              </h2>
              <p className="text-[13.5px] leading-relaxed text-[#45514B]">
                {step.description}
              </p>

              {step.actionHint ? (
                <div className="border-l-2 bg-[#F3F7F2] px-2.5 py-1.5 font-mono text-[11px] text-[#09100E]" style={{ borderColor: step.accent }}>
                  {step.actionHint}
                </div>
              ) : null}

              <div className="flex items-center justify-between gap-2 border-t border-[#D6DFD9] pt-3">
                <button
                  type="button"
                  disabled={stepIdx === 0}
                  onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
                  className="inline-flex min-h-[36px] items-center gap-1 px-2 text-[13px] text-[#58645E] hover:text-[#09100E] disabled:opacity-40"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="min-h-[36px] px-2 font-mono text-[11px] uppercase text-[#58645E] hover:text-[#09100E]"
                  >
                    Skip
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (stepIdx < WORKSPACE_TOUR_STEPS.length - 1) setStepIdx((i) => i + 1);
                      else finish();
                    }}
                    className="inline-flex min-h-[36px] items-center gap-1.5 bg-[#09100E] px-3.5 text-[13px] font-medium text-white hover:bg-[#1C2623]"
                  >
                    {stepIdx === WORKSPACE_TOUR_STEPS.length - 1 ? "Finish" : "Next"}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * Plain-English Help & Guides Panel rendered inside the workspace Help dialog.
 */
export function HelpGuidesContent({
  onStartTour,
  onResetGuide,
  onOpenProjects,
}: {
  onStartTour: () => void;
  onResetGuide: () => void;
  onOpenProjects: () => void;
}) {
  const faqs = [
    {
      q: "Does AI change my tasks or deadlines automatically?",
      a: "No. Strata only suggests changes with the exact diff and source message. An owner or admin must approve before any committed date moves.",
    },
    {
      q: "How does Strata detect a delay?",
      a: "When someone posts a delay update on a task that has a due date, Strata follows all dependent tasks across Mon–Fri working days and calculates which deadlines move.",
    },
    {
      q: "What is real vs sample data?",
      a: "Everything inside your personal workspace is saved to MongoDB. The public /demo and /tour routes use isolated sample data and never touch your real projects.",
    },
  ];

  return (
    <div className="space-y-5">
      <div>
        <span className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.045em] text-[#58645E]">
          <HelpCircle className="h-3.5 w-3.5" />
          Help & learning center
        </span>
        <h2 className="mt-1 text-[24px] font-normal tracking-[-0.03em]">
          Learn Strata in two minutes.
        </h2>
        <p className="mt-1 text-[14px] text-[#58645E]">
          Start the interactive spotlight tour, jump to keyboard shortcuts, or browse common questions.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={onStartTour}
          className="inline-flex min-h-[42px] items-center gap-2 bg-[#09100E] px-4 text-[13px] font-medium text-white hover:bg-[#1C2623]"
        >
          <Play className="h-3.5 w-3.5" />
          Start spotlight tour
        </button>
        <button
          type="button"
          onClick={onOpenProjects}
          className="inline-flex min-h-[42px] items-center gap-2 border border-[#65746B] px-3.5 text-[13px] hover:bg-[#EEF3EC]"
        >
          <Sparkles className="h-3.5 w-3.5" />
          Open projects
        </button>
        <button
          type="button"
          onClick={onResetGuide}
          className="inline-flex min-h-[42px] items-center gap-1.5 border border-[#D6DFD9] px-3 text-[12px] font-mono uppercase text-[#58645E] hover:text-[#09100E]"
        >
          <RotateCcw className="h-3 w-3" />
          Reset checklist
        </button>
      </div>

      <section className="border-t border-[#D6DFD9] pt-4">
        <h3 className="font-mono text-[11px] uppercase tracking-[0.045em] text-[#58645E]">
          Keyboard shortcuts
        </h3>
        <div className="mt-2 grid grid-cols-2 gap-2 text-[13px]">
          <div className="flex items-center justify-between border border-[#D6DFD9] px-2.5 py-1.5">
            <span>Search workspace</span>
            <kbd className="font-mono text-[11px]">Ctrl / ⌘ K</kbd>
          </div>
          <div className="flex items-center justify-between border border-[#D6DFD9] px-2.5 py-1.5">
            <span>Help & guides</span>
            <kbd className="font-mono text-[11px]">?</kbd>
          </div>
          <div className="flex items-center justify-between border border-[#D6DFD9] px-2.5 py-1.5">
            <span>Close dialog / tour</span>
            <kbd className="font-mono text-[11px]">Esc</kbd>
          </div>
          <div className="flex items-center justify-between border border-[#D6DFD9] px-2.5 py-1.5">
            <span>Navigate tour</span>
            <kbd className="font-mono text-[11px]">← / →</kbd>
          </div>
        </div>
      </section>

      <section className="border-t border-[#D6DFD9] pt-4">
        <h3 className="font-mono text-[11px] uppercase tracking-[0.045em] text-[#58645E]">
          Common questions
        </h3>
        <div className="mt-2 divide-y divide-[#D6DFD9] border border-[#D6DFD9]">
          {faqs.map((f) => (
            <details key={f.q} className="group p-3">
              <summary className="cursor-pointer text-[14px] font-medium text-[#09100E]">
                {f.q}
              </summary>
              <p className="mt-1.5 text-[13px] leading-relaxed text-[#58645E]">{f.a}</p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}
