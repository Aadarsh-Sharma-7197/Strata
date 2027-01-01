"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  History,
  Maximize2,
  Minimize2,
  Plus,
  RotateCcw,
  Square,
  Trash2,
  X,
} from "lucide-react";
import { AssistantBlockRenderer } from "./assistant-blocks";
import { AssistantMark } from "./assistant-mark";
import { useAssistant } from "./assistant-provider";
import type { AssistantRouteType } from "@/lib/assistant-contracts";

function getWelcomePrompts(routeType: AssistantRouteType): string[] {
  switch (routeType) {
    case "project":
    case "work":
    case "timeline":
    case "plan":
    case "discussion":
    case "decisions":
    case "activity":
      return [
        "Summarize this project",
        "Are we on schedule?",
        "What's blocking progress?",
        "Create a task in this project",
      ];
    case "task":
      return [
        "Explain this task",
        "What needs to happen first?",
        "Who is waiting for this?",
        "Break this into smaller tasks",
      ];
    case "document":
      return [
        "Summarize this document",
        "Extract action items",
        "Find related tasks",
      ];
    case "meeting":
      return [
        "Summarize this meeting",
        "What was decided?",
        "Create tasks from this meeting",
      ];
    case "impact":
      return [
        "Why was this change suggested?",
        "Which tasks are affected?",
        "What happens if I approve?",
        "What happens if I reject?",
      ];
    default:
      return [
        "What should I work on today?",
        "I've been away for two days — what changed and is anything at risk?",
        "Which tasks are overdue?",
        "How do I change a deadline safely?",
      ];
  }
}

export function AssistantTrigger() {
  const { open, setOpen, busy, error } = useAssistant();
  return (
    <button
      type="button"
      onClick={() => setOpen(!open)}
      aria-label="Open Strata Assistant (Ctrl+Shift+K)"
      title="Strata Assistant (Ctrl+Shift+K)"
      aria-expanded={open}
      className={`inline-flex h-10 items-center gap-2 border px-2.5 text-[13px] font-medium transition-colors ${
        open
          ? "border-ink bg-brief text-ink"
          : "border-rule bg-paper text-ink hover:border-ink"
      }`}
    >
      <AssistantMark size={18} state={busy ? "thinking" : error ? "error" : "idle"} />
      <span className="hidden sm:inline">Assistant</span>
      <kbd className="hidden rounded-none border border-rule bg-[#F5F8F4] px-1 py-0.5 font-mono text-[10px] text-muted xl:inline">
        ⇧⌘K
      </kbd>
    </button>
  );
}

export function AssistantPanel() {
  const {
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
    stopGeneration,
    startNewConversation,
    selectConversation,
    deleteConversation,
    retryLast,
  } = useAssistant();

  const [showHistory, setShowHistory] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showScrollDown, setShowScrollDown] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const firstName = userName.split(" ")[0] ?? "there";
  const prompts = getWelcomePrompts(routeContext.routeType);

  useEffect(() => {
    if (open) {
      window.setTimeout(() => inputRef.current?.focus(), 60);
    }
  }, [open]);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 140;
    if (nearBottom) el.scrollTop = el.scrollHeight;
  }, [messages, statusLabel]);

  if (!open) return null;

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    setShowScrollDown(el.scrollHeight - el.scrollTop - el.clientHeight > 180);
  };

  const handleCopy = (id: string, text: string) => {
    void navigator.clipboard
      .writeText(text)
      .then(() => {
        setCopiedId(id);
        window.setTimeout(() => setCopiedId(null), 1600);
      })
      .catch(() => setCopiedId(null));
  };

  const submit = () => {
    if (!draft.trim() || busy) return;
    void sendMessage(draft);
    if (inputRef.current) inputRef.current.style.height = "auto";
  };

  return (
    <aside
      role="complementary"
      aria-label="Strata Assistant"
      className={`fixed inset-0 z-40 flex flex-col border-l border-ink bg-paper shadow-xl transition-[width] duration-200 md:inset-y-0 md:left-auto md:right-0 md:top-[56px] ${
        expanded ? "md:w-[680px] md:max-w-[92vw]" : "md:w-[430px] md:max-w-[92vw]"
      }`}
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b border-rule bg-[#F6F8F5] px-4 py-3">
        <div className="flex min-w-0 items-center gap-2">
          <AssistantMark
            size={20}
            state={busy ? "thinking" : error ? "error" : messages.length > 0 ? "done" : "idle"}
          />
          <div className="min-w-0">
            <div className="truncate text-[14px] font-medium text-ink">Strata Assistant</div>
            <div className="truncate font-mono text-[10px] uppercase tracking-[0.04em] text-muted">
              Grounded in your workspace
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            title="Conversation history"
            aria-label="Conversation history"
            onClick={() => setShowHistory((v) => !v)}
            className={`inline-flex h-8 w-8 items-center justify-center border ${
              showHistory ? "border-ink bg-brief text-ink" : "border-transparent text-muted hover:border-rule hover:text-ink"
            }`}
          >
            <History className="h-4 w-4" />
          </button>
          <button
            type="button"
            title="New conversation"
            aria-label="New conversation"
            onClick={() => {
              setShowHistory(false);
              startNewConversation();
            }}
            className="inline-flex h-8 w-8 items-center justify-center border border-transparent text-muted hover:border-rule hover:text-ink"
          >
            <Plus className="h-4 w-4" />
          </button>
          <button
            type="button"
            title={expanded ? "Shrink panel" : "Expand panel"}
            aria-label={expanded ? "Shrink assistant panel" : "Expand assistant panel"}
            onClick={() => setExpanded(!expanded)}
            className="hidden h-8 w-8 items-center justify-center border border-transparent text-muted hover:border-rule hover:text-ink md:inline-flex"
          >
            {expanded ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            title="Close assistant (Esc)"
            aria-label="Close Strata Assistant"
            onClick={() => setOpen(false)}
            className="inline-flex h-8 w-8 items-center justify-center border border-transparent text-muted hover:border-rule hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Context indicator bar */}
      <div className="flex items-center justify-between gap-2 border-b border-rule px-4 py-1.5 text-[11px]">
        <span className="inline-flex items-center gap-1.5 text-muted">
          <span
            className={`inline-block h-1.5 w-1.5 ${
              includeContext ? "bg-work-side" : "bg-rule"
            }`}
            aria-hidden="true"
          />
          {includeContext ? routeContext.label : "Searching entire workspace"}
        </span>
        {routeContext.routeType !== "home" ? (
          <button
            type="button"
            onClick={() => setIncludeContext(!includeContext)}
            className="text-[11px] text-impact hover:underline"
          >
            {includeContext ? "Use full workspace" : "Use current page"}
          </button>
        ) : null}
      </div>

      {/* History View */}
      {showHistory ? (
        <div className="flex-1 overflow-y-auto p-4">
          <div className="mb-3 font-mono text-[11px] uppercase tracking-[0.045em] text-muted">
            Your conversations
          </div>
          {conversations.length === 0 ? (
            <p className="text-[13px] text-muted">
              No saved conversations yet. Start asking a question below.
            </p>
          ) : (
            <div className="space-y-1.5">
              {conversations.map((c) => (
                <div
                  key={c.id}
                  className={`flex items-center justify-between gap-2 border px-3 py-2 text-[13px] ${
                    c.id === activeConversationId
                      ? "border-ink bg-brief/30"
                      : "border-rule bg-paper hover:border-ink"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      selectConversation(c.id);
                      setShowHistory(false);
                    }}
                    className="min-w-0 flex-1 truncate text-left font-medium text-ink"
                  >
                    {c.title}
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete conversation ${c.title}`}
                    onClick={() => {
                      if (window.confirm("Delete this conversation?")) {
                        void deleteConversation(c.id);
                      }
                    }}
                    className="inline-flex h-7 w-7 shrink-0 items-center justify-center text-muted hover:text-risk"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        /* Scrollable Conversation */
        <div
          ref={scrollRef}
          onScroll={handleScroll}
          className="relative flex-1 space-y-4 overflow-y-auto p-4"
        >
          {messages.length === 0 ? (
            <div className="space-y-5 pt-4">
              <div className="space-y-2">
                <AssistantMark size={32} state="idle" />
                <h2 className="text-[22px] font-normal tracking-[-0.03em] text-ink">
                  How can I help, {firstName}?
                </h2>
                <p className="text-[13px] leading-relaxed text-muted">
                  Ask me about your projects, find information, summarize meetings, or prepare a
                  task update before saving.
                </p>
              </div>

              <div className="space-y-2">
                <div className="font-mono text-[10px] uppercase tracking-[0.045em] text-muted">
                  Suggested for this page
                </div>
                <div className="grid grid-cols-1 gap-1.5">
                  {prompts.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => void sendMessage(prompt)}
                      className="flex items-center justify-between gap-2 border border-rule bg-paper px-3 py-2.5 text-left text-[13px] text-ink transition-colors hover:border-ink hover:bg-[#F5F8F4]"
                    >
                      <span>{prompt}</span>
                      <ArrowUp className="h-3.5 w-3.5 shrink-0 rotate-45 text-muted" aria-hidden="true" />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={msg.role === "user" ? "flex justify-end" : "space-y-2.5"}
              >
                {msg.role === "user" ? (
                  <div className="max-w-[85%] border border-ink bg-ink px-3.5 py-2 text-[13px] leading-relaxed text-white">
                    {msg.text}
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <div className="flex items-start gap-2">
                      <AssistantMark size={16} state={busy && !msg.text ? "thinking" : "idle"} className="mt-0.5" />
                      <div className="min-w-0 flex-1 space-y-2.5">
                        {msg.text ? (
                          <p className="text-[13.5px] leading-relaxed text-ink">{msg.text}</p>
                        ) : (
                          <p className="text-[12px] text-muted" role="status">
                            {statusLabel || "Working…"}
                          </p>
                        )}

                        {msg.blocks.map((block, idx) => (
                          <AssistantBlockRenderer
                            key={`${msg.id}-b-${idx}`}
                            block={block}
                            workspaceId={workspaceId}
                            onFollowUp={(f) => void sendMessage(f)}
                          />
                        ))}

                        {msg.text && !busy ? (
                          <div className="flex flex-wrap items-center gap-2 pt-0.5">
                            <button
                              type="button"
                              onClick={() => handleCopy(msg.id, msg.text)}
                              className="inline-flex items-center gap-1 text-[11px] text-muted hover:text-ink"
                            >
                              {copiedId === msg.id ? (
                                <>
                                  <Check className="h-3 w-3 text-work-side" /> Copied
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3 w-3" /> Copy
                                </>
                              )}
                            </button>
                            {msg.modeLabel === "live_ai" ? (
                              <span className="font-mono text-[10px] uppercase text-muted">
                                AI summary
                              </span>
                            ) : (
                              <span className="font-mono text-[10px] uppercase text-muted">
                                Workspace data
                              </span>
                            )}
                          </div>
                        ) : null}

                        {msg.followUps.length > 0 && !busy ? (
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {msg.followUps.map((f) => (
                              <button
                                key={f}
                                type="button"
                                onClick={() => void sendMessage(f)}
                                className="border border-rule bg-[#F6F8F5] px-2 py-1 text-[11px] text-ink hover:border-ink"
                              >
                                {f}
                              </button>
                            ))}
                          </div>
                        ) : null}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ))
          )}

          {error ? (
            <div role="alert" className="space-y-2 border border-risk/30 bg-risk-tint p-3 text-[12px] text-risk">
              <p>{error}</p>
              <button
                type="button"
                onClick={() => void retryLast()}
                className="inline-flex items-center gap-1 font-medium underline"
              >
                <RotateCcw className="h-3 w-3" /> Try again
              </button>
            </div>
          ) : null}
        </div>
      )}

      {/* Scroll to latest */}
      {showScrollDown && !showHistory ? (
        <button
          type="button"
          onClick={() => {
            if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
          }}
          className="absolute bottom-[96px] right-4 inline-flex items-center gap-1 border border-ink bg-paper px-2.5 py-1 text-[11px] text-ink shadow-sm"
        >
          <ArrowDown className="h-3 w-3" /> Latest
        </button>
      ) : null}

      {/* Persistent Composer */}
      <div className="border-t border-rule bg-[#F6F8F5] p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div className="flex items-end gap-2 border border-outline bg-paper px-2.5 py-2 focus-within:border-ink">
          <textarea
            ref={inputRef}
            rows={1}
            value={draft}
            aria-label="Ask Strata Assistant"
            placeholder="Ask anything or describe a task update…"
            onChange={(e) => {
              setDraft(e.target.value);
              e.target.style.height = "auto";
              e.target.style.height = Math.min(e.target.scrollHeight, 120) + "px";
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                submit();
              }
            }}
            className="max-h-[120px] min-h-[26px] flex-1 resize-none bg-transparent text-[13.5px] leading-snug text-ink placeholder:text-muted focus:outline-none"
          />
          {busy ? (
            <button
              type="button"
              onClick={stopGeneration}
              aria-label="Stop generating"
              title="Stop"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center border border-ink bg-ink text-white hover:bg-[#1C2623]"
            >
              <Square className="h-3 w-3 fill-current" />
            </button>
          ) : (
            <button
              type="button"
              disabled={!draft.trim()}
              onClick={submit}
              aria-label="Send message"
              title="Send (Enter)"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center border border-ink bg-ink text-white hover:bg-[#1C2623] disabled:opacity-35"
            >
              <ArrowUp className="h-4 w-4" />
            </button>
          )}
        </div>
        <div className="mt-1.5 flex items-center justify-between text-[10px] text-muted">
          <span>Enter to send · Shift+Enter for new line</span>
          <span>Changes require your confirmation</span>
        </div>
      </div>
    </aside>
  );
}
