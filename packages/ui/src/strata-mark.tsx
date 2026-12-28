"use client";

import React from "react";

export function StrataMark({ size = 28, className = "" }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      aria-hidden="true"
      className={className}
    >
      <path d="M0 0H32V32H0Z" fill="#09100E" />
      <path d="M6 12L16 7L26 12L16 17Z" fill="#CBFF37" />
      <path d="M6 18L16 23L26 18V21L16 26L6 21Z" fill="#CBFF37" />
    </svg>
  );
}

export function StrataWordmark({ size = 28 }: { size?: number }) {
  return (
    <span className="inline-flex items-center gap-2.5 font-sans text-[17px] font-medium tracking-[-0.03em] text-ink">
      <StrataMark size={size} />
      <span>Strata</span>
    </span>
  );
}
