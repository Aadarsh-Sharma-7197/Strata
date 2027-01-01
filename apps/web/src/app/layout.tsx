import { ScrollEngine } from "@/components/scroll-engine";
import "lenis/dist/lenis.css";
import "../../../../packages/ui/src/tokens.css";
import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import { Providers } from "@/components/providers";
import "./globals.css";
import "./craft.css";
import "./scenes.css";
import "./product.css";
import "./today.css";
import "./clarity.css";
import "./studio.css";
import "./intelligence.css";

export const metadata: Metadata = {
  title: {
    default: "Strata — AI Operating System for Teams",
    template: "%s · Strata",
  },
  description:
    "Plan projects, connect conversations and meeting notes to tasks, and preview how delays affect your team’s deadlines.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable}`}>
      <body className="min-h-screen bg-paper font-sans text-ink antialiased">
        <a href="#main-content" className="skip-link">
          Skip to main content
        </a>
        <ScrollEngine />
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}

