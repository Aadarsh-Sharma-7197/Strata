"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import type {
  AssistantContext,
  AssistantConversation,
  AssistantMessage,
  AssistantRouteType,
} from "@/lib/assistant-contracts";
import { humanizeError } from "@/lib/ux-copy";

export interface DerivedRouteContext {
  routeType: AssistantRouteType;
  label: string;
  projectId?: string;
  taskId?: string;
  docId?: string;
  meetingId?: string;
  signalId?: string;
  proposalId?: string;
}

function parseRouteContext(pathname: string): DerivedRouteContext {
  const impact = pathname.match(/\/projects\/([^/]+)\/impact\/([^/]+)/);
  if (impact) {
    return { routeType: "impact", label: "Using this schedule review", projectId: impact[1], signalId: impact[2] };
  }
  const task = pathname.match(/\/projects\/([^/]+)\/work\/([^/]+)/);
  if (task) {
    return { routeType: "task", label: "Using this task", projectId: task[1], taskId: task[2] };
  }
  const projSub = pathname.match(/\/projects\/([^/]+)\/(work|timeline|plan|discussion|decisions|activity)/);
  if (projSub) {
    return { routeType: projSub[2] as AssistantRouteType, label: "Using this project", projectId: projSub[1] };
  }
  const proj = pathname.match(/\/projects\/([^/]+)$/);
  if (proj) {
    return { routeType: "project", label: "Using this project", projectId: proj[1] };
  }
  const doc = pathname.match(/\/docs\/([^/]+)/);
  if (doc) {
    return { routeType: "document", label: "Using this document", docId: doc[1] };
  }
  const meeting = pathname.match(/\/meetings\/([^/]+)/);
  if (meeting) {
    return { routeType: "meeting", label: "Using this meeting", meetingId: meeting[1] };
  }
  const approval = pathname.match(/\/approvals\/([^/]+)/);
  if (approval) {
    return { routeType: "approval", label: "Using this change summary", proposalId: approval[1] };
  }
  if (pathname.endsWith("/projects")) return { routeType: "projects", label: "Viewing all projects" };
  if (pathname.endsWith("/docs")) return { routeType: "documents", label: "Viewing documents" };
  if (pathname.endsWith("/meetings")) return { routeType: "meetings", label: "Viewing meetings" };
  if (pathname.endsWith("/inbox")) return { routeType: "inbox", label: "Viewing inbox" };
  if (pathname.endsWith("/health")) return { routeType: "health", label: "Viewing project health" };
  if (pathname.includes("/settings")) return { routeType: "settings", label: "Viewing settings" };
  return { routeType: "home", label: "Searching your workspace" };
}

interface AssistantContextValue {
  workspaceId: string;
  userName: string;
  open: boolean;
  expanded: boolean;
  includeContext: boolean;
  routeContext: DerivedRouteContext;
  conversations: AssistantConversation[];
  activeConversationId: string | null;
  messages: AssistantMessage[];
  draft: string;
  busy: boolean;
  statusLabel: string;
  error: string | null;
  setOpen: (open: boolean) => void;
  setExpanded: (expanded: boolean) => void;
  setIncludeContext: (value: boolean) => void;
  setDraft: (value: string) => void;
  sendMessage: (text: string) => Promise<void>;
  openWithPrompt: (text: string) => void;
  stopGeneration: () => void;
  startNewConversation: () => void;
  selectConversation: (id: string) => void;
  deleteConversation: (id: string) => Promise<void>;
  retryLast: () => Promise<void>;
}

const Ctx = createContext<AssistantContextValue | null>(null);

export function AssistantProvider({
  workspaceId,
  userName,
  children,
}: {
  workspaceId: string;
  userName: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [includeContext, setIncludeContext] = useState(true);
  const [conversations, setConversations] = useState<AssistantConversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<AssistantMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [statusLabel, setStatusLabel] = useState("");
  const [error, setError] = useState<string | null>(null);
  const lastSentRef = useRef("");
  const abortRef = useRef<AbortController | null>(null);
  const loadedWsRef = useRef("");

  const routeContext = useMemo(() => parseRouteContext(pathname), [pathname]);

  // Reset conversation state when switching workspaces (strict tenant isolation)
  useEffect(() => {
    if (loadedWsRef.current !== workspaceId) {
      loadedWsRef.current = workspaceId;
      setConversations([]);
      setActiveConversationId(null);
      setMessages([]);
      setError(null);
    }
  }, [workspaceId]);

  // Load private conversations lazily when panel opens
  useEffect(() => {
    if (!open) return;
    let active = true;
    fetch(`/api/v1/workspaces/${workspaceId}/assistant`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && data?.conversations) setConversations(data.conversations);
      })
      .catch(() => {
        // Non-blocking
      });
    return () => {
      active = false;
    };
  }, [open, workspaceId]);

  // Keyboard shortcut: Ctrl/Cmd + Shift + K (preserves Ctrl/Cmd + K search!)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((v) => !v);
      } else if (e.key === "Escape" && open) {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const stopGeneration = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setBusy(false);
    setStatusLabel("");
  }, []);

  const sendMessage = useCallback(
    async (raw: string) => {
      const text = raw.trim();
      if (!text || busy) return;
      setError(null);
      setDraft("");
      setBusy(true);
      setStatusLabel("Understanding your question…");
      lastSentRef.current = text;

      const userMsg: AssistantMessage = {
        id: `local-u-${Date.now()}`,
        role: "user",
        text,
        blocks: [],
        followUps: [],
        createdAt: new Date().toISOString(),
      };
      const streamId = `local-a-${Date.now()}`;
      setMessages((prev) => [
        ...prev,
        userMsg,
        {
          id: streamId,
          role: "assistant",
          text: "",
          blocks: [],
          followUps: [],
          createdAt: new Date().toISOString(),
        },
      ]);

      const contextPayload: AssistantContext = {
        workspaceId,
        routeType: routeContext.routeType,
        projectId: routeContext.projectId,
        taskId: routeContext.taskId,
        docId: routeContext.docId,
        meetingId: routeContext.meetingId,
        signalId: routeContext.signalId,
        proposalId: routeContext.proposalId,
        includeContext,
      };

      const ctrl = new AbortController();
      abortRef.current = ctrl;

      try {
        const res = await fetch(`/api/v1/workspaces/${workspaceId}/assistant`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "text/event-stream",
          },
          body: JSON.stringify({
            conversationId: activeConversationId ?? undefined,
            message: text,
            context: contextPayload,
          }),
          signal: ctrl.signal,
        });

        if (!res.ok || !res.body) {
          throw new Error(
            humanizeError(
              undefined,
              "Strata Assistant is temporarily unavailable, but you can still search your workspace and browse projects.",
              res.status,
            ),
          );
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let eventName = "message";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const parts = buffer.split("\n\n");
          buffer = parts.pop() ?? "";
          for (const chunk of parts) {
            const lines = chunk.split("\n");
            let dataRaw = "";
            for (const line of lines) {
              if (line.startsWith("event:")) eventName = line.slice(6).trim();
              else if (line.startsWith("data:")) dataRaw += line.slice(5).trim();
            }
            if (!dataRaw) continue;
            const data = JSON.parse(dataRaw);
            if (eventName === "status") {
              setStatusLabel(data.label ?? "");
            } else if (eventName === "delta") {
              setMessages((prev) =>
                prev.map((m) => (m.id === streamId ? { ...m, text: m.text + (data.text ?? "") } : m)),
              );
            } else if (eventName === "complete") {
              setActiveConversationId(data.conversationId);
              setMessages((prev) =>
                prev.map((m) => (m.id === streamId ? (data.message as AssistantMessage) : m)),
              );
              setConversations((prev) => {
                const rest = prev.filter((c) => c.id !== data.conversationId);
                return [
                  {
                    id: data.conversationId,
                    workspaceId,
                    userId: "",
                    title: data.conversationTitle,
                    messages: [],
                    lastTaskIds: [],
                    lastProjectId: routeContext.projectId ?? null,
                    createdAt: new Date().toISOString(),
                    updatedAt: new Date().toISOString(),
                  },
                  ...rest,
                ];
              });
            } else if (eventName === "error") {
              setError(data.message ?? "Something went wrong. Please try again.");
            }
          }
        }
      } catch (err) {
        if ((err as Error)?.name === "AbortError") {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === streamId && !m.text
                ? { ...m, text: "Generation stopped." }
                : m,
            ),
          );
        } else {
          setError(
            humanizeError(
              err,
              "Strata Assistant couldn't finish this request. You can still search your workspace and browse projects.",
            ),
          );
          setMessages((prev) => prev.filter((m) => m.id !== streamId));
        }
      } finally {
        abortRef.current = null;
        setBusy(false);
        setStatusLabel("");
      }
    },
    [activeConversationId, busy, includeContext, routeContext, workspaceId],
  );

  const openWithPrompt = useCallback(
    (text: string) => {
      setOpen(true);
      void sendMessage(text);
    },
    [sendMessage],
  );

  const startNewConversation = useCallback(() => {
    stopGeneration();
    setActiveConversationId(null);
    setMessages([]);
    setError(null);
  }, [stopGeneration]);

  const selectConversation = useCallback(
    (id: string) => {
      const found = conversations.find((c) => c.id === id);
      if (found) {
        setActiveConversationId(id);
        setMessages(found.messages ?? []);
        setError(null);
      }
    },
    [conversations],
  );

  const deleteConversation = useCallback(
    async (id: string) => {
      try {
        await fetch(
          `/api/v1/workspaces/${workspaceId}/assistant?conversationId=${encodeURIComponent(id)}`,
          { method: "DELETE" },
        );
        setConversations((prev) => prev.filter((c) => c.id !== id));
        if (activeConversationId === id) {
          setActiveConversationId(null);
          setMessages([]);
        }
      } catch {
        setError("We couldn't delete that conversation right now.");
      }
    },
    [activeConversationId, workspaceId],
  );

  const retryLast = useCallback(async () => {
    if (lastSentRef.current) await sendMessage(lastSentRef.current);
  }, [sendMessage]);

  const value: AssistantContextValue = {
    workspaceId,
    userName,
    open,
    expanded,
    includeContext,
    routeContext,
    conversations,
    activeConversationId,
    messages,
    draft,
    busy,
    statusLabel,
    error,
    setOpen,
    setExpanded,
    setIncludeContext,
    setDraft,
    sendMessage,
    openWithPrompt,
    stopGeneration,
    startNewConversation,
    selectConversation,
    deleteConversation,
    retryLast,
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAssistant() {
  const value = useContext(Ctx);
  if (!value) throw new Error("useAssistant must be used inside AssistantProvider");
  return value;
}

export function AskAssistantButton({
  prompt,
  label = "Ask assistant",
  className = "",
}: {
  prompt: string;
  label?: string;
  className?: string;
}) {
  const ctx = useContext(Ctx);
  if (!ctx) return null;
  return (
    <button
      type="button"
      onClick={() => ctx.openWithPrompt(prompt)}
      className={`inline-flex min-h-[34px] items-center gap-1.5 border border-rule bg-paper px-3 text-[12px] font-medium text-ink transition-colors hover:border-ink hover:bg-brief/30 ${className}`}
    >
      {label}
    </button>
  );
}
