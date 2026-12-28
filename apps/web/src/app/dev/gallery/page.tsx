"use client";

import React, { useState } from "react";
import { PublicHeader } from "@/components/public-header";
import {
  AvatarCircle,
  EmptyState,
  HoldToConfirm,
  LiquidHeartButton,
  MagneticArrowLink,
  OriginMenu,
  PermissionDeniedState,
  PrimaryButton,
  ProgressActionButton,
  RiskBanner,
  SearchExpandTrigger,
  SecondaryButton,
  SkeletonBlock,
  StatusPill,
  SuccessNotice,
  TabPillGlide,
  ToggleSquash,
  VelocityTiltCard,
} from "@strata/ui";

export default function DevGalleryPage() {
  const [toggle, setToggle] = useState(true);
  const [tab, setTab] = useState<"reported" | "whatif">("reported");
  const [loading, setLoading] = useState(false);
  const [heart, setHeart] = useState(false);
  const [heartCount, setHeartCount] = useState(2);
  const [message, setMessage] = useState<string | null>(null);

  return (
    <div className="min-h-screen bg-paper">
      <PublicHeader />
      <main id="main-content" className="mx-auto w-full max-w-[1200px] px-[3%] py-12">
        <span className="strata-label-pill">Dev Gallery · All 10 Transitions (06-motion.md)</span>
        <h1 className="mt-4 text-[clamp(32px,4vw,48px)] font-normal tracking-[-0.045em] text-ink">
          Component & motion system
        </h1>

        {message ? (
          <div className="mt-4">
            <SuccessNotice title={message} />
          </div>
        ) : null}

        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
          <section className="border border-rule p-5">
            <h2 className="font-mono text-[12px] uppercase tracking-[0.045em] text-muted">1. Toggle Squash (80/160/240ms)</h2>
            <div className="mt-3">
              <ToggleSquash
                checked={toggle}
                onChange={setToggle}
                label="Deadline reminders"
                description="1 working day before handoff and overdue notices"
              />
            </div>
          </section>

          <section className="border border-rule p-5">
            <h2 className="font-mono text-[12px] uppercase tracking-[0.045em] text-muted">2. Hold to Confirm (sample archive only)</h2>
            <div className="mt-4">
              <HoldToConfirm
                label="Archive sample"
                onConfirm={() => setMessage("Sample archive confirmed (never used for agent approval).")}
              />
            </div>
          </section>

          <section className="border border-rule p-5">
            <h2 className="font-mono text-[12px] uppercase tracking-[0.045em] text-muted">3. Magnetic Arrow Link (landing CTA only)</h2>
            <div className="mt-4">
              <MagneticArrowLink href="/demo">Explore demo</MagneticArrowLink>
            </div>
          </section>

          <section className="border border-rule p-5">
            <h2 className="font-mono text-[12px] uppercase tracking-[0.045em] text-muted">4. Tab Pill Glide (210ms)</h2>
            <div className="mt-4">
              <TabPillGlide
                ariaLabel="Gallery scenario switch"
                value={tab}
                onChange={setTab}
                items={[
                  { value: "reported", label: "Mar 9" },
                  { value: "whatif", label: "Mar 8" },
                ]}
              />
            </div>
          </section>

          <section className="border border-rule p-5">
            <h2 className="font-mono text-[12px] uppercase tracking-[0.045em] text-muted">5. Skeleton Handoff</h2>
            <div className="mt-4 space-y-2">
              <SkeletonBlock className="h-6 w-2/3" />
              <SkeletonBlock className="h-4 w-full" />
              <SkeletonBlock className="h-4 w-5/6" />
            </div>
          </section>

          <section className="border border-rule p-5">
            <h2 className="font-mono text-[12px] uppercase tracking-[0.045em] text-muted">6. Button to Progress (120ms)</h2>
            <div className="mt-4">
              <ProgressActionButton
                idleLabel="Draft plan"
                loading={loading}
                stageLabel="Checking duplicates…"
                onClick={() => {
                  setLoading(true);
                  window.setTimeout(() => {
                    setLoading(false);
                    setMessage("Draft plan stage finished.");
                  }, 1200);
                }}
              />
            </div>
          </section>

          <section className="border border-rule p-5">
            <h2 className="font-mono text-[12px] uppercase tracking-[0.045em] text-muted">7. Origin-Aware Menu (140ms)</h2>
            <div className="mt-4">
              <OriginMenu
                triggerLabel="Task actions ▾"
                items={[
                  { label: "Add predecessor", onSelect: () => setMessage("Selected Add predecessor.") },
                  { label: "Open inspector", onSelect: () => setMessage("Selected Open inspector.") },
                  { label: "Mark blocked", danger: true, onSelect: () => setMessage("Selected Mark blocked.") },
                ]}
              />
            </div>
          </section>

          <section className="border border-rule p-5">
            <h2 className="font-mono text-[12px] uppercase tracking-[0.045em] text-muted">8. Search Expand Trigger</h2>
            <div className="mt-4">
              <SearchExpandTrigger onOpen={() => setMessage("Global search triggered (use Ctrl/Cmd+K in workspace).")} />
            </div>
          </section>

          <section className="border border-rule p-5">
            <h2 className="font-mono text-[12px] uppercase tracking-[0.045em] text-muted">9. Velocity Tilt Tile (±2° clamp)</h2>
            <div className="mt-4">
              <VelocityTiltCard className="border border-ink bg-brief p-4 font-mono text-[12px] uppercase">
                Move mouse horizontally across this tile
              </VelocityTiltCard>
            </div>
          </section>

          <section className="border border-rule p-5">
            <h2 className="font-mono text-[12px] uppercase tracking-[0.045em] text-muted">10. Liquid Heart Reaction</h2>
            <div className="mt-4">
              <LiquidHeartButton
                active={heart}
                count={heartCount}
                onToggle={() => {
                  setHeart((v) => !v);
                  setHeartCount((c) => (heart ? c - 1 : c + 1));
                }}
              />
            </div>
          </section>
        </div>

        {/* Status Pills & States */}
        <section className="mt-10 space-y-5 border-t border-rule pt-8">
          <h2 className="text-[22px] font-medium text-ink">Tokens, pills & states</h2>
          <div className="flex flex-wrap gap-2">
            <StatusPill tone="brief" label="01 Brief" />
            <StatusPill tone="evidence" label="02 Evidence" />
            <StatusPill tone="work" label="03 Work" />
            <StatusPill tone="impact" label="04 Impact" />
            <StatusPill tone="decision" label="05 Decision" />
            <StatusPill tone="risk" label="1 working day late" />
            <StatusPill tone="ink" label="Fixture replay" />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <PrimaryButton>Primary action</PrimaryButton>
            <SecondaryButton>Secondary action</SecondaryButton>
            <SecondaryButton disabled>Disabled action</SecondaryButton>
            <AvatarCircle initials="ML" color="#421471" title="Maya Lin" />
            <AvatarCircle initials="MP" color="#2453D6" title="Mina Patel" />
            <AvatarCircle initials="JR" color="#009569" title="Jon Reyes" />
          </div>
          <RiskBanner
            headline="Guest Checkout may miss Friday by 1 working day."
            supporting="Mina expects the API on Mar 9. Integration and regression need four working days."
          />
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <EmptyState
              title="No pending reviews"
              description="Everything on your critical path is currently committed and on track."
            />
            <PermissionDeniedState />
          </div>
        </section>
      </main>
    </div>
  );
}
