"use client";

import React from "react";
import { AuthArt } from "./auth-art";
import Link from "next/link";
import { StrataWordmark } from "@strata/ui";

const STACK_LAYERS = [
  {
    id: "brief",
    num: "01",
    name: "Intelligence",
    color: "#C4FF32",
    side: "#7EAA1B",
    fg: "#090D0B",
    y: 76,
  },
  {
    id: "evidence",
    num: "02",
    name: "Knowledge",
    color: "#FFCC21",
    side: "#B99013",
    fg: "#090D0B",
    y: 138,
  },
  {
    id: "work",
    num: "03",
    name: "Collaboration",
    color: "#20E8A2",
    side: "#138B66",
    fg: "#090D0B",
    y: 200,
  },
  {
    id: "impact",
    num: "04",
    name: "Projects",
    color: "#3869FA",
    side: "#143793",
    fg: "#FFFFFF",
    y: 262,
  },
  {
    id: "decision",
    num: "05",
    name: "Workspace",
    color: "#7117CF",
    side: "#290950",
    fg: "#FFFFFF",
    y: 324,
  },
] as const;

export type AuthStackLayer = (typeof STACK_LAYERS)[number]["id"];

export function AuthSplitLayout({
  artwork,
  activeLayer = "decision",
  stepLabel,
  heading,
  subheading,
  children,
}: {
  artwork?: "signin" | "signup";
  activeLayer?: AuthStackLayer;
  stepLabel: string;
  heading: string;
  subheading: string;
  children: React.ReactNode;
}) {
  const activeMeta = STACK_LAYERS.find((l) => l.id === activeLayer) ?? STACK_LAYERS[4];

  return (
    <div className="grid min-h-screen grid-cols-1 bg-paper text-ink lg:grid-cols-[46%_54%]">
      {/* Left: Crisp Form Column */}
      <div className="flex flex-col justify-between px-6 py-8 sm:px-10 lg:border-r lg:border-rule lg:px-14">
        <div className="flex items-center justify-between">
          <Link href="/" aria-label="Strata home">
            <StrataWordmark size={26} />
          </Link>
          <Link
            href="/"
            className="font-mono text-[11px] uppercase tracking-[0.045em] text-muted hover:text-ink"
          >
            ← Home
          </Link>
        </div>

        <main id="main-content" className="mx-auto my-10 w-full max-w-[420px]">
          <span className="strata-label-pill">{stepLabel}</span>
          <h1 className="mt-4 font-sans text-[clamp(32px,3.6vw,50px)] font-normal leading-[1.03] tracking-[-0.045em] text-ink">
            {heading}
          </h1>
          <p className="mt-2.5 text-[15px] leading-relaxed text-muted">{subheading}</p>
          <div className="mt-7">{children}</div>
        </main>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-rule pt-4 font-mono text-[10px] uppercase tracking-[0.045em] text-muted">
          <span>Strata · Secure Auth</span>
          <Link href="/privacy" className="hover:text-ink">
            Privacy & data boundaries
          </Link>
        </div>
      </div>

      {artwork ? (
        <AuthArt variant={artwork} />
      ) : (
        <aside
          aria-hidden="true"
          className="relative hidden flex-col items-center justify-center overflow-hidden bg-[#F5F8F5] px-10 py-12 lg:flex"
        >
          <div className="w-full max-w-[540px]">
            <svg viewBox="0 0 540 420" className="block h-auto w-full overflow-visible">
              {[...STACK_LAYERS].reverse().map((layer) => {
                const isActive = layer.id === activeLayer;
                return (
                  <g
                    key={layer.id}
                    style={{
                      transform: isActive ? "translateX(26px) translateY(-3px)" : "translateX(0px)",
                      filter: isActive ? "none" : "brightness(1.22) saturate(0.45)",
                      transition:
                        "transform 280ms cubic-bezier(0.2, 0.8, 0.2, 1), filter 220ms ease-out",
                    }}
                  >
                    <line
                      x1="120"
                      y1={layer.y}
                      x2="178"
                      y2={layer.y}
                      stroke={isActive ? "#090D0B" : "#C9D3CC"}
                      strokeWidth={isActive ? 1.5 : 1}
                    />
                    <g transform={`translate(320 ${layer.y})`}>
                      <path fill={layer.side} d="M-142 0v12l142 68v-12Z" />
                      <path fill={layer.side} d="M142 0v12l-142 68v-12Z" />
                      <path fill="#000" opacity={0.22} d="M142 0v12l-142 68v-12Z" />
                      <path
                        fill={layer.color}
                        stroke="#FFFFFF"
                        strokeWidth={1.3}
                        d="M-142 0 0 -68 142 0 0 68Z"
                      />
                    </g>
                    <text
                      x="110"
                      y={layer.y + 4}
                      textAnchor="end"
                      fontFamily="monospace"
                      fontSize="11"
                      fill={isActive ? "#090D0B" : "#7A857F"}
                      fontWeight={isActive ? "600" : "400"}
                    >
                      {layer.num} · {layer.name.toUpperCase()}
                    </text>
                  </g>
                );
              })}
            </svg>

            <div
              className="mt-6 flex items-center justify-between border border-ink px-5 py-4 transition-colors duration-200"
              style={{ backgroundColor: activeMeta.color, color: activeMeta.fg }}
            >
              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.05em] opacity-85">
                  Layer {activeMeta.num} / 05
                </div>
                <div className="mt-0.5 text-[20px] font-normal tracking-[-0.03em]">
                  {activeMeta.name}
                </div>
              </div>
              <span className="font-mono text-[11px] uppercase tracking-[0.04em] opacity-90">
                One connected workspace
              </span>
            </div>
          </div>
        </aside>
      )}
    </div>
  );
}
