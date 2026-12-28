"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  Bell,
  BookOpen,
  Calendar,
  FolderKanban,
  Home,
  Inbox,
  Menu,
  MoreHorizontal,
  Search,
  Settings,
  X,
} from "lucide-react";
import {
  AvatarCircle,
  SkeletonBlock,
  SearchExpandTrigger,
  StatusPill,
  StrataMark,
} from "@strata/ui";

interface SearchHit {
  id: string;
  resourceType: string;
  projectName: string;
  title: string;
  excerpt: string;
  href: string;
}

interface SearchPayload {
  modeLabel: string;
  results: SearchHit[];
  citedAnswer: {
    text: string;
    citations: { title: string; href: string }[];
    abstained: boolean;
  };
  tookMs: number;
}

export function WorkspaceShell({
  workspaceId,
  workspaceName,
  userName,
  userInitials,
  userColor,
  userRoleLabel,
  unreadCount,
  children,
}: {
  workspaceId: string;
  workspaceName: string;
  userName: string;
  userInitials: string;
  userColor: string;
  userRoleLabel: string;
  unreadCount: number;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [searchData, setSearchData] = useState<SearchPayload | null>(null);
  const [searching, setSearching] = useState(false);
  const [error, fail] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const navItems = [
    { href: `/w/${workspaceId}/today`, label: "Today", icon: Home },
    { href: `/w/${workspaceId}/inbox`, label: "Inbox", icon: Inbox, badge: unreadCount },
    { href: `/w/${workspaceId}/projects`, label: "Projects", icon: FolderKanban },
    { href: `/w/${workspaceId}/meetings`, label: "Meetings", icon: Calendar },
    { href: `/w/${workspaceId}/docs`, label: "Docs", icon: BookOpen },
    { href: `/w/${workspaceId}/health`, label: "Health", icon: Activity },
    { href: `/w/${workspaceId}/settings`, label: "Settings", icon: Settings },
  ];

  // Global Ctrl/Cmd+K shortcut
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDrawerOpen(false);
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setDrawerOpen(false);
        setSearchOpen(true);
      } else if (e.key === "Escape" && searchOpen) {
        setSearchOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [searchOpen]);

  useEffect(() => {
    if (searchOpen) {
      const prev = document.activeElement as HTMLElement;
      const box = inputRef.current!.closest<HTMLElement>(".search-expand")!;
      const rect = document
        .querySelector('[aria-label="Search workspace (Ctrl+K)"]')
        ?.getBoundingClientRect();
      box.style.setProperty(
        "--dx",
        (rect ? rect.left + rect.width / 2 : innerWidth / 2) - innerWidth / 2 + "px",
      );
      box.style.setProperty("--dy", (rect?.top ?? 0) - 64 + "px");
      inputRef.current?.focus();
      const trap = (event: KeyboardEvent) => {
        if (event.key !== "Tab") return;
        const list = box.querySelectorAll<HTMLElement>("input,button");
        const first = list[0],
          last = list[list.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last?.focus();
        }
        if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first?.focus();
        }
      };
      document.addEventListener("keydown", trap);
      return () => {
        document.removeEventListener("keydown", trap);
        prev?.focus({ preventScroll: true });
      };
    }
  }, [searchOpen]);

  useEffect(() => {
    if (!searchOpen || !query.trim()) {
      setSearchData(null);
      return;
    }
    setSearching(true);
    fail(false);
    setSearchData(null);
    const ctrl = new AbortController();
    const timer = window.setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(
          `/api/v1/workspaces/${workspaceId}/search?q=${encodeURIComponent(query)}`,
          { signal: ctrl.signal },
        );
        if (res.ok) {
          const data = await res.json();
          if (!ctrl.signal.aborted) setSearchData(data);
        } else fail(true);
      } catch {
        if (!ctrl.signal.aborted) fail(true);
      } finally {
        if (!ctrl.signal.aborted) setSearching(false);
      }
    }, 150);
    return () => {
      ctrl.abort();
      window.clearTimeout(timer);
    };
  }, [query, searchOpen, workspaceId]);

  return (
    <div className="flex min-h-screen flex-col bg-paper text-ink">
      {/* Persistent 56px Top Bar */}
      <header className="sticky top-0 z-30 flex h-[56px] items-center justify-between gap-3 border-b border-rule bg-paper px-3 sm:px-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            aria-label="Open navigation menu"
            onClick={() => setDrawerOpen(true)}
            className="inline-flex h-10 w-10 items-center justify-center border border-transparent text-ink hover:border-rule lg:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>
          <Link href="/" className="shrink-0" aria-label="Strata landing page">
            <StrataMark size={24} />
          </Link>
          <span className="truncate font-sans text-[14px] font-medium text-ink">
            {workspaceName}
          </span>
          <span className="hidden sm:inline-flex">
            <StatusPill tone="evidence" label="Local test data" />
          </span>
        </div>

        <div className="flex items-center gap-2">
          <SearchExpandTrigger onOpen={() => setSearchOpen(true)} />
          <Link
            href={`/w/${workspaceId}/inbox`}
            aria-label={`Inbox (${unreadCount} unread)`}
            className="relative inline-flex h-10 w-10 items-center justify-center border border-transparent text-ink hover:border-rule"
          >
            <Bell className="h-4 w-4" />
            {unreadCount > 0 ? (
              <span className="absolute right-1.5 top-1.5 flex h-4 min-w-[16px] items-center justify-center bg-risk px-1 font-mono text-[10px] text-white">
                {unreadCount}
              </span>
            ) : null}
          </Link>
          <Link
            href="/signin"
            title={`${userName} · ${userRoleLabel} (switch identity)`}
            className="inline-flex items-center gap-2 border border-rule bg-paper px-2 py-1 hover:border-outline"
          >
            <AvatarCircle initials={userInitials} color={userColor} size={24} title={userName} />
            <span className="hidden max-w-[100px] truncate text-[12px] font-medium md:inline">
              {userName}
            </span>
          </Link>
        </div>
      </header>

      <div className="flex flex-1">
        {/* Desktop 224px Rail */}
        <aside
          aria-label="Workspace navigation"
          className="hidden w-[224px] shrink-0 flex-col border-r border-rule bg-[#F6F8F5] lg:flex"
        >
          <nav className="flex-1 space-y-0.5 p-3">
            {navItems.map((item) => {
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex min-h-[38px] items-center justify-between px-2.5 text-[14px] transition-colors ${
                    active
                      ? "border-l-[3px] border-ink bg-brief font-medium text-ink"
                      : "border-l-[3px] border-transparent text-muted hover:bg-[#EAF0E8] hover:text-ink"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    {item.label}
                  </span>
                  {item.badge && item.badge > 0 ? (
                    <span className="font-mono text-[11px] text-risk">{item.badge}</span>
                  ) : null}
                </Link>
              );
            })}

            {workspaceId === "ws-strata-demo" && (
              <div className="pt-5">
                <div className="px-2.5 pb-1.5 font-mono text-[10px] uppercase tracking-[0.06em] text-muted">
                  Pinned project
                </div>
                <Link
                  href={`/w/${workspaceId}/projects/proj-guest-checkout`}
                  className={`flex min-h-[36px] items-center gap-2 px-2.5 text-[13px] ${
                    pathname.includes("proj-guest-checkout")
                      ? "bg-ink font-medium text-white"
                      : "text-ink hover:bg-[#EAF0E8]"
                  }`}
                >
                  <span className="h-2 w-2 shrink-0 bg-impact" />
                  <span className="truncate">Guest Checkout</span>
                </Link>
              </div>
            )}
          </nav>

          <div className="border-t border-rule p-3 font-mono text-[10px] uppercase tracking-[0.045em] text-muted">
            <div>Mode: local_dev</div>
            <div className="mt-0.5">AI: Fixture replay</div>
          </div>
        </aside>

        {/* Mobile Drawer */}
        {drawerOpen ? (
          <div
            role="dialog"
            aria-label="Navigation"
            aria-modal="true"
            className="fixed inset-0 z-50 flex lg:hidden"
          >
            <div className="drawer-panel overflow-auto w-[260px] border-r border-ink bg-paper p-4">
              <div className="mb-4 flex items-center justify-between">
                <span className="font-medium text-ink">{workspaceName}</span>
                <button
                  type="button"
                  aria-label="Close navigation menu"
                  onClick={() => setDrawerOpen(false)}
                  className="inline-flex h-10 w-10 items-center justify-center border border-rule"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <nav className="space-y-1">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setDrawerOpen(false)}
                      className="flex min-h-[44px] items-center gap-3 px-2 text-[15px] text-ink hover:bg-[#EEF3EC]"
                    >
                      <Icon className="h-4 w-4" />
                      {item.label}
                    </Link>
                  );
                })}
              </nav>
            </div>
            <button
              type="button"
              aria-label="Close menu backdrop"
              onClick={() => setDrawerOpen(false)}
              className="flex-1 bg-ink/40"
            />
          </div>
        ) : null}

        {/* Main content area */}
        <main id="main-content" className="min-w-0 flex-1 px-4 pb-24 pt-5 sm:px-6 lg:pb-12">
          <div className="workspace-body" key={pathname}>
            {children}
          </div>
        </main>
      </div>

      {/* Mobile Bottom Navigation (<768px) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 left-0 right-0 z-30 grid grid-cols-4 border-t border-rule bg-paper md:hidden"
      >
        <Link
          href={`/w/${workspaceId}/today`}
          className="flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-[11px] text-ink"
        >
          <Home className="h-4 w-4" />
          Today
        </Link>
        <Link
          href={`/w/${workspaceId}/projects`}
          className="flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-[11px] text-ink"
        >
          <FolderKanban className="h-4 w-4" />
          Projects
        </Link>
        <Link
          href={`/w/${workspaceId}/inbox`}
          className="flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-[11px] text-ink"
        >
          <Inbox className="h-4 w-4" />
          Inbox
        </Link>
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          className="flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-[11px] text-ink"
        >
          <MoreHorizontal className="h-4 w-4" />
          More
        </button>
      </nav>

      {/* Ctrl/Cmd+K Search Expand Dialog */}
      {searchOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Workspace search"
          className="fixed inset-0 z-50 flex items-start justify-center bg-ink/45 p-4 pt-16"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSearchOpen(false);
          }}
        >
          <div className="search-expand w-full max-w-[720px] border border-ink bg-paper">
            <div className="flex items-center gap-2 border-b border-rule px-4 py-3">
              <Search className="h-4 w-4 text-muted" aria-hidden="true" />
              <input
                ref={inputRef}
                aria-label="Search workspace records"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder='Search tasks, decisions, messages (try "Why did checkout move?")'
                className="w-full bg-transparent text-[15px] text-ink placeholder:text-muted focus:outline-none"
              />
              <StatusPill tone="neutral" label="Text only" />
              <button
                type="button"
                aria-label="Close search"
                onClick={() => setSearchOpen(false)}
                className="inline-flex h-8 w-8 items-center justify-center text-muted hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-[60vh] overflow-y-auto p-4">
              {!query.trim() ? (
                <div className="space-y-2 text-[13px] text-muted">
                  <div className="font-mono text-[11px] uppercase tracking-[0.045em]">
                    Try asking
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {["Why did checkout move?", "GC-101", "mobile Safari", "rollback"].map(
                      (sample) => (
                        <button
                          key={sample}
                          type="button"
                          onClick={() => setQuery(sample)}
                          className="border border-rule bg-[#F5F8F4] px-2.5 py-1 text-[13px] text-ink hover:border-ink"
                        >
                          {sample}
                        </button>
                      ),
                    )}
                  </div>
                </div>
              ) : searching ? (
                <div role="status" className="space-y-3">
                  <span className="sr-only">Searching authorized records…</span>
                  <SkeletonBlock />
                  <SkeletonBlock className="w-2/3 h-5" />
                </div>
              ) : error ? (
                <p role="alert">Search unavailable. Try again shortly.</p>
              ) : searchData ? (
                <div className="space-y-4 result-in">
                  <div className="border-l-[3px] border-impact bg-impact-tint p-3">
                    <div className="font-mono text-[10px] uppercase tracking-[0.045em] text-impact">
                      Evidence-grounded answer · {searchData.tookMs}ms · {searchData.modeLabel}
                    </div>
                    <p className="mt-1 text-[14px] text-ink">{searchData.citedAnswer.text}</p>
                    {searchData.citedAnswer.citations.length > 0 ? (
                      <div className="mt-2 flex flex-wrap gap-2">
                        {searchData.citedAnswer.citations.map((c) => (
                          <button
                            key={c.href}
                            type="button"
                            onClick={() => {
                              setSearchOpen(false);
                              router.push(c.href);
                            }}
                            className="border border-impact/40 bg-paper px-2 py-0.5 font-mono text-[11px] text-impact hover:underline"
                          >
                            {c.title} →
                          </button>
                        ))}
                      </div>
                    ) : null}
                  </div>

                  {searchData.results.length === 0 ? (
                    <p className="text-[14px] text-muted">No matching permitted results.</p>
                  ) : (
                    <div className="divide-y divide-rule border border-rule">
                      {searchData.results.map((r) => (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => {
                            setSearchOpen(false);
                            router.push(r.href);
                          }}
                          className="block w-full px-3 py-2.5 text-left hover:bg-[#F3F7F2]"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[14px] font-medium text-ink">{r.title}</span>
                            <span className="font-mono text-[10px] uppercase text-muted">
                              {r.resourceType}
                            </span>
                          </div>
                          <p className="mt-0.5 line-clamp-1 text-[12px] text-muted">{r.excerpt}</p>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
