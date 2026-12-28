import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/**/*.{ts,tsx,mdx}",
    "../../packages/ui/src/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        paper: "var(--paper)",
        ink: "var(--ink)",
        muted: "var(--muted)",
        rule: "var(--rule)",
        outline: "var(--outline)",
        brief: {
          DEFAULT: "var(--brief)",
          tint: "var(--brief-tint)",
          side: "var(--brief-side)",
        },
        evidence: {
          DEFAULT: "var(--evidence)",
          tint: "var(--evidence-tint)",
          side: "var(--evidence-side)",
        },
        work: {
          DEFAULT: "var(--work)",
          tint: "var(--work-tint)",
          side: "var(--work-side)",
        },
        impact: {
          DEFAULT: "var(--impact)",
          tint: "var(--impact-tint)",
          side: "var(--impact-side)",
        },
        decision: {
          DEFAULT: "var(--decision)",
          tint: "var(--decision-tint)",
          side: "var(--decision-side)",
        },
        risk: {
          DEFAULT: "var(--risk)",
          tint: "var(--risk-tint)",
        },
        focus: "var(--focus)",
      },
      fontFamily: {
        sans: ["var(--font-geist-sans)", "system-ui", "-apple-system", "Arial", "sans-serif"],
        mono: ["var(--font-geist-mono)", "ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
      spacing: {
        1: "4px",
        2: "8px",
        3: "12px",
        4: "16px",
        6: "24px",
        8: "32px",
        12: "48px",
        16: "64px",
        24: "96px",
      },
      maxWidth: {
        public: "1560px",
        reading: "68ch",
      },
    },
  },
  plugins: [],
};

export default config;
