"use client";

import React from "react";

export type AssistantMarkState = "idle" | "thinking" | "done" | "error";

/**
 * Custom Strata Assistant mark inspired by Strata's five architectural layers.
 * Crisp isometric plates with restrained state motion (no glowing orbs or robot icons).
 */
export function AssistantMark({
  size = 20,
  state = "idle",
  className = "",
}: {
  size?: number;
  state?: AssistantMarkState;
  className?: string;
}) {
  const colors = [
    { top: "#421471", y: 15.5, delay: "0ms" },
    { top: "#2453D6", y: 12.6, delay: "70ms" },
    { top: "#23E6A4", y: 9.7, delay: "140ms" },
    { top: "#F7CE29", y: 6.8, delay: "210ms" },
    { top: state === "error" ? "#942D18" : "#CBFF37", y: 3.9, delay: "280ms" },
  ];

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      {colors.map((layer, i) => (
        <path
          key={i}
          d={`M12 ${layer.y} L20 ${layer.y + 3.2} L12 ${layer.y + 6.4} L4 ${layer.y + 3.2} Z`}
          fill={layer.top}
          stroke="#09100E"
          strokeWidth={0.75}
          strokeLinejoin="round"
          style={
            state === "thinking"
              ? {
                  animation: `strata-assistant-pulse 1.1s ease-in-out ${layer.delay} infinite`,
                  transformOrigin: "12px 12px",
                }
              : state === "done" && i === 4
                ? { transform: "translateY(-0.6px)", transition: "transform 220ms ease" }
                : undefined
          }
        />
      ))}
    </svg>
  );
}
