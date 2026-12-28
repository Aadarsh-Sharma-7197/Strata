"use client";

import React, { useEffect, useRef, useState } from "react";
import { Heart, Loader2, Search } from "lucide-react";

/**
 * 1. Toggle squash (06-motion.md) — 80ms squash, 160ms travel, 240ms settle.
 */
export function ToggleSquash({
  checked,
  onChange,
  label,
  description,
  disabled = false,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  description?: string;
  disabled?: boolean;
}) {
  const [squashing, setSquashing] = useState(false);

  const toggle = () => {
    if (disabled) return;
    setSquashing(true);
    onChange(!checked);
    window.setTimeout(() => setSquashing(false), 160);
  };

  return (
    <div className="flex min-h-[44px] items-center justify-between gap-4 py-2">
      <div>
        <div className="text-[14px] font-medium text-ink">{label}</div>
        {description ? <div className="text-[13px] text-muted">{description}</div> : null}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={toggle}
        className={`relative inline-flex h-7 w-12 shrink-0 toggle-switch items-center border transition-colors duration-150 ${
          checked ? "border-ink bg-ink" : "border-outline bg-paper"
        } disabled:cursor-not-allowed disabled:opacity-50`}
      >
        <span
          className={`block h-5 w-5 transition-transform duration-200 ${
            checked ? "translate-x-6 bg-brief" : "translate-x-0.5 bg-ink"
          }`}
          style={{
            transform: `${checked ? "translateX(24px)" : "translateX(2px)"} ${
              squashing ? "scaleX(1.12) scaleY(0.9)" : "scaleX(1) scaleY(1)"
            }`,
            transitionTimingFunction: "cubic-bezier(0.2, 0.8, 0.2, 1)",
          }}
        />
      </button>
    </div>
  );
}

/**
 * 2. Hold to confirm (06-motion.md) — 900ms linear fill for sample archive ONLY.
 * Always provides a conventional accessible button alternative. Never used for agent approval.
 */
export function HoldToConfirm({
  label,
  onConfirm,
  alternativeLabel = "Confirm without holding",
}: {
  label: string;
  onConfirm: () => void;
  alternativeLabel?: string;
}) {
  const [holding, setHolding] = useState(false);
  const [ready, setReady] = useState(false);
  const allowed = useRef(false);
  const timerRef = useRef<number | null>(null);

  const cancel = () => {
    setHolding(false);
    setReady(false);
    allowed.current = false;
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  const startHold = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!e.isPrimary || e.button !== 0) return;
    e.currentTarget.focus();
    setHolding(true);
    timerRef.current = window.setTimeout(() => {
      allowed.current = true;
      setReady(true);
    }, 900);
  };

  useEffect(() => {
    window.addEventListener("blur", cancel);
    return () => {
      window.removeEventListener("blur", cancel);
      cancel();
    };
  }, []);

  return (
    <div className="flex flex-wrap items-center gap-3">
      <button
        type="button"
        onPointerDown={startHold}
        onPointerUp={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          if (
            e.isPrimary &&
            allowed.current &&
            e.clientX >= rect.left &&
            e.clientX <= rect.right &&
            e.clientY >= rect.top &&
            e.clientY <= rect.bottom
          )
            onConfirm();
          cancel();
        }}
        onPointerLeave={cancel}
        onPointerCancel={cancel}
        onBlur={cancel}
        onKeyDown={(e) => {
          if (e.key === "Escape") cancel();
        }}
        className="relative inline-flex min-h-[44px] items-center overflow-hidden border border-outline bg-paper px-4 py-2 font-sans text-[14px] font-medium text-ink"
      >
        <span
          aria-hidden="true"
          className="absolute inset-0 origin-left bg-risk-tint transition-transform"
          style={{
            transform: holding ? "scaleX(1)" : "scaleX(0)",
            transitionDuration: holding ? "900ms" : "120ms",
            transitionTimingFunction: "linear",
          }}
        />
        <span className="relative">
          {ready ? "Release to confirm" : holding ? "Keep holding…" : `${label} (hold 0.9s)`}
        </span>
      </button>
      <button
        type="button"
        onClick={onConfirm}
        className="min-h-[44px] px-2 font-mono text-[12px] uppercase tracking-[0.04em] text-muted underline underline-offset-4 hover:text-ink"
      >
        {alternativeLabel}
      </button>
    </div>
  );
}

/**
 * 3. Magnetic button (06-motion.md) — public "Explore demo" arrow only.
 * Clickable rectangle stays stationary; arrow shifts up to 4px on fine pointers.
 */
export function MagneticArrowLink({
  href,
  children,
  className = "",
}: {
  href: string;
  children: React.ReactNode;
  className?: string;
}) {
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  const onMove = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(pointer: coarse), (prefers-reduced-motion: reduce)").matches
    )
      return;
    const rect = e.currentTarget.getBoundingClientRect();
    const dx = (e.clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
    const dy = (e.clientY - (rect.top + rect.height / 2)) / (rect.height / 2);
    setOffset({
      x: Math.max(-4, Math.min(4, dx * 4)),
      y: Math.max(-4, Math.min(4, dy * 4)),
    });
  };

  return (
    <a
      href={href}
      onMouseMove={onMove}
      data-magnet=""
      onMouseLeave={() => setOffset({ x: 0, y: 0 })}
      className={`inline-flex min-h-[44px] items-center justify-center gap-2 border border-ink bg-ink px-5 py-2.5 font-sans text-[15px] font-medium text-white hover:bg-[#1C2623] ${className}`}
    >
      <span>{children}</span>
      <span
        aria-hidden="true"
        className="inline-block transition-transform duration-150 ease-out"
        style={{ transform: `translate(${offset.x}px, ${offset.y}px)` }}
      >
        →
      </span>
    </a>
  );
}

/**
 * 4. Tab pill glide (06-motion.md) — rectangular lime indicator gliding 210ms.
 */
export function TabPillGlide<T extends string>({
  items,
  value,
  onChange,
  ariaLabel,
}: {
  items: { value: T; label: string }[];
  value: T;
  onChange: (next: T) => void;
  ariaLabel: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const btnRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [indicator, setIndicator] = useState<{ left: number; width: number }>({
    left: 3,
    width: 100,
  });

  useEffect(() => {
    const idx = items.findIndex((i) => i.value === value);
    const btn = btnRefs.current[idx];
    const container = containerRef.current;
    if (btn && container) {
      const measure = () => setIndicator({ left: btn.offsetLeft, width: btn.offsetWidth });
      measure();
      const observer = new ResizeObserver(measure);
      observer.observe(container);
      btnRefs.current.forEach((b) => {
        if (b) observer.observe(b);
      });
      return () => observer.disconnect();
    }
  }, [value, items]);

  return (
    <div
      ref={containerRef}
      role="group"
      aria-label={ariaLabel}
      className="relative inline-flex border border-rule bg-[#E9EEE9] p-[3px]"
    >
      <span
        aria-hidden="true"
        className="absolute left-0 bottom-[3px] top-[3px] bg-brief transition-[transform,width] duration-200"
        style={{
          width: `${indicator.width}px`,
          transform: `translateX(${indicator.left}px)`,
          transitionTimingFunction: "cubic-bezier(0.2, 0.8, 0.2, 1)",
        }}
      />
      {items.map((item, idx) => {
        const active = item.value === value;
        return (
          <button
            key={item.value}
            ref={(el) => {
              btnRefs.current[idx] = el;
            }}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(item.value)}
            className="relative z-10 min-h-[38px] min-w-[92px] whitespace-nowrap px-3.5 py-1.5 font-mono text-[12px] uppercase tracking-[0.04em] text-ink"
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}

/**
 * 5. Skeleton handoff (06-motion.md) — stable dimensional placeholder.
 */
export function SkeletonBlock({ className = "h-5 w-full" }: { className?: string }) {
  return <div aria-hidden="true" className={`handoff-skeleton bg-[#E5EBE6] ${className}`} />;
}

/**
 * 6. Button to progress (06-motion.md) — keeps width, displays real stage.
 */
export function ProgressActionButton({type='button',
  idleLabel,
  loading,
  stageLabel,
  onClick,
  disabled,
  className = "",
}: {
  idleLabel: string;
  loading: boolean;
  stageLabel?: string;
  type?:'button'|'submit'; onClick?: () => void;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      aria-busy={loading}
      data-progress=""
      disabled={disabled || loading}
      className={`inline-flex min-h-[44px] min-w-[168px] items-center justify-center gap-2 border border-ink bg-ink px-4 py-2 font-sans text-[14px] font-medium text-white transition-colors duration-100 hover:bg-[#1C2623] disabled:cursor-not-allowed disabled:opacity-60 ${className}`}
    >
      {loading ? (
        <>
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          <span className="font-mono text-[12px] uppercase tracking-[0.04em]">
            {stageLabel ?? "Working…"}
          </span>
        </>
      ) : (
        <span>{idleLabel}</span>
      )}
    </button>
  );
}

/**
 * 7. Origin-aware menu (06-motion.md) — 140ms scale 0.98→1, Escape closes & restores focus.
 */
export function OriginMenu({
  triggerLabel,
  items,
}: {
  triggerLabel: string;
  items: { label: string; onSelect: () => void; danger?: boolean }[];
}) {
  const [open, setOpen] = useState(false);
  const [position, place] = useState({ up: false, right: true });
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const trigger = triggerRef.current!;
    const menu = trigger.nextElementSibling as HTMLElement;
    const align = () => {
      const r = trigger.getBoundingClientRect();
      place({
        up: innerHeight - r.bottom < menu.offsetHeight + 10 && r.top > innerHeight - r.bottom,
        right: r.right >= menu.offsetWidth + 8,
      });
    };
    align();
    const outside = (e: Event) => {
      if (!trigger.parentElement?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    window.addEventListener("resize", align);
    menu.querySelector("button")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      window.removeEventListener("resize", align);
    };
  }, [open]);

  return (
    <div className="relative inline-block">
      <button
        ref={triggerRef}
        type="button"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex min-h-[44px] items-center gap-2 border border-outline bg-paper px-3 font-mono text-[12px] uppercase tracking-[0.04em] text-ink hover:bg-[#EEF3EC]"
      >
        {triggerLabel}
      </button>
      {open ? (
        <div
          role="menu"
          aria-label={triggerLabel}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              const buttons = Array.from(e.currentTarget.querySelectorAll("button"));
              buttons[
                (buttons.indexOf(document.activeElement as HTMLButtonElement) +
                  (e.key === "ArrowDown" ? 1 : -1) +
                  buttons.length) %
                  buttons.length
              ]?.focus();
            }
          }}
          className="absolute z-40 min-w-[200px] origin-top-right border border-ink bg-paper py-1 shadow-none"
          style={{
            [position.up ? "bottom" : "top"]: "calc(100% + 4px)",
            [position.right ? "right" : "left"]: 0,
            transformOrigin:
              (position.up ? "bottom" : "top") + " " + (position.right ? "right" : "left"),
            animation: "origin-open 160ms var(--ease-panel) both",
          }}
        >
          {items.map((item) => (
            <button
              key={item.label}
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                item.onSelect();
                triggerRef.current?.focus();
              }}
              className={`block min-h-[40px] w-full px-3 py-2 text-left text-[14px] hover:bg-[#EEF3EC] ${
                item.danger ? "text-risk" : "text-ink"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/**
 * 8. Search expand trigger (06-motion.md) — opens global search (Ctrl/Cmd+K).
 */
export function SearchExpandTrigger({ onOpen }: { onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label="Search workspace (Ctrl+K)"
      className="inline-flex min-h-[38px] items-center gap-2 border border-rule bg-paper px-3 text-[13px] text-muted transition-colors duration-100 hover:border-outline hover:text-ink"
    >
      <Search className="h-4 w-4" aria-hidden="true" />
      <span className="hidden sm:inline">Search</span>
      <kbd className="hidden border border-rule bg-[#F2F5F2] px-1.5 py-0.5 font-mono text-[10px] text-muted md:inline">
        ⌘K
      </kbd>
    </button>
  );
}

/**
 * 9. Velocity tilt card (06-motion.md) — public visual tiles only, clamped ±2°.
 */
export function VelocityTiltCard({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const [tilt, setTilt] = useState(0);
  const reset = useRef<number>(0),
    lastTime = useRef(0);
  useEffect(() => () => clearTimeout(reset.current), []);
  const lastX = useRef<number | null>(null);

  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse" || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (lastX.current !== null) {
      const v = ((e.clientX - lastX.current) * 16) / Math.max(4, e.timeStamp - lastTime.current);
      setTilt(Math.max(-2, Math.min(2, v * 0.15)));
    }
    lastX.current = e.clientX;
    lastTime.current = e.timeStamp;
    clearTimeout(reset.current);
    reset.current = window.setTimeout(() => setTilt(0), 110);
  };

  const onLeave = () => {
    lastX.current = null;
    setTilt(0);
  };

  return (
    <div
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      style={{
        transform: `rotate(${tilt}deg)`,
        transition: "transform 180ms cubic-bezier(0.2, 0.8, 0.2, 1)",
      }}
      className={className}
    >
      {children}
    </div>
  );
}

/**
 * 10. Liquid heart reaction (06-motion.md) — 180ms fill, 300ms settle.
 * Never used for task completion, risk or approval.
 */
export function LiquidHeartButton({
  active,
  count,
  onToggle,
}: {
  active: boolean;
  count: number;
  onToggle: () => void;
}) {
  const [pulse, setPulse] = useState(false);

  const handleClick = () => {
    setPulse(true);
    onToggle();
    window.setTimeout(() => setPulse(false), 300);
  };

  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={`Heart reaction (${count})`}
      onClick={handleClick}
      className={`inline-flex min-h-[32px] items-center gap-1.5 border px-2 py-1 font-mono text-[11px] transition-colors duration-150 ${
        active
          ? "border-risk/40 bg-risk-tint text-risk"
          : "border-rule bg-paper text-muted hover:text-ink"
      }`}
    >
      <span className={pulse ? "heart beat" : "heart"} aria-hidden="true">
        <Heart size={17} />
        <Heart size={17} className="heart-fill" fill="currentColor" />
      </span>
      <span className="tabular-nums">{count}</span>
    </button>
  );
}
