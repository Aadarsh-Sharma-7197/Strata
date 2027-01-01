"use client";

import React, { useState } from "react";
import Link from "next/link";
import type { Message, Thread, User } from "@strata/contracts";
import { AvatarCircle, LiquidHeartButton, PrimaryButton, StatusPill } from "@strata/ui";
import { humanDate, humanizeError } from "@/lib/ux-copy";

export function DiscussionClient({
  workspaceId,
  projectId,
  threads,
  initialMessages,
  users,
  currentUserId,
}: {
  workspaceId: string;
  projectId: string;
  threads: Thread[];
  initialMessages: Message[];
  users: User[];
  currentUserId: string;
}) {
  const [activeThreadId, setActiveThreadId] = useState(threads[0]?.id ?? "");
  const [messages, setMessages] = useState<Message[]>(initialMessages);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState<{ text: string; signalId?: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const threadMessages = messages.filter((m) => m.threadId === activeThreadId);
  const getUser = (id: string) => users.find((u) => u.id === id);

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() || !activeThreadId) return;
    setSending(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(
        `/api/v1/workspaces/${workspaceId}/threads/${activeThreadId}/messages`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            clientMessageId: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            text: text.trim(),
          }),
        },
      );
      const data = await res.json();
      if (!res.ok) {
        setError(humanizeError(data?.error?.message, "We couldn't send your message. Please try again.", res.status));
        return;
      }
      setMessages((prev) => [...prev, data.message as Message]);
      setText("");
      if (data.signal) {
        setNotice({
          text:
            data.signal.intent === "delay_report"
              ? `A potential delay was found: ${data.signal.reason}`
              : `Update noted: ${data.signal.reason}`,
          signalId: data.signal.intent === "delay_report" ? data.signal.id : undefined,
        });
      }
    } catch (err) {
      setError(humanizeError(err, "We couldn't send your message. Check your connection and try again."));
    } finally {
      setSending(false);
    }
  };

  const toggleHeart = async (messageId: string) => {
    try {
      const res = await fetch(`/api/v1/workspaces/${workspaceId}/messages/${messageId}/reactions`, {
        method: "POST",
      });
      if (!res.ok) {
        setError("Reaction could not be saved. Please retry.");
        return;
      }
      setError(null);
      const data = await res.json();
      setMessages((prev) => prev.map((m) => (m.id === messageId ? (data.message as Message) : m)));
    } catch {
      setError("Reaction could not be saved. Check your connection.");
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[260px_1fr]">
      <aside className="border border-rule bg-paper p-3">
        <div className="mb-2 px-2 font-mono text-[11px] uppercase tracking-[0.045em] text-muted">
          Threads
        </div>
        <div className="space-y-1">
          {threads.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveThreadId(t.id)}
              className={`block min-h-[40px] w-full px-3 py-2 text-left text-[14px] ${
                t.id === activeThreadId
                  ? "bg-ink font-medium text-white"
                  : "text-ink hover:bg-[#EEF3EC]"
              }`}
            >
              {t.title}
            </button>
          ))}
        </div>
        <div className="mt-4 border-t border-rule px-2 pt-3 text-[11px] text-muted">
          Refresh the page to see new replies from teammates.
        </div>
      </aside>

      <section className="flex flex-col border border-rule bg-paper">
        <div className="flex items-center justify-between border-b border-rule px-5 py-3">
          <h2 className="text-[16px] font-medium text-ink">
            {threads.find((t) => t.id === activeThreadId)?.title ?? "Discussion"}
          </h2>
          <StatusPill tone="evidence" label="Sample thread" />
        </div>

        <div className="flex-1 divide-y divide-rule px-5">
          {threadMessages.map((m) => {
            const author = getUser(m.authorId);
            const heart = m.reactions.find((r) => r.emoji === "heart");
            const active = heart?.userIds.includes(currentUserId) ?? false;
            return (
              <div key={m.id} className="flex gap-3 py-4">
                <AvatarCircle
                  initials={author?.initials ?? "??"}
                  color={author?.avatarColor ?? "#09100E"}
                  size={32}
                  title={author?.name}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[14px] font-medium text-ink">
                      {author?.name ?? "Team member"}
                    </span>
                    <span className="font-mono text-[11px] text-muted">
                      {humanDate(m.createdAt)}
                    </span>
                  </div>
                  <p className="mt-1 text-[14px] leading-relaxed text-ink">{m.text}</p>
                  <div className="mt-2">
                    <LiquidHeartButton
                      active={active}
                      count={heart?.userIds.length ?? 0}
                      onToggle={() => toggleHeart(m.id)}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {notice ? (
          <div className="mx-5 mb-3 flex flex-wrap items-center justify-between gap-2 border border-impact/40 bg-impact-tint p-3 text-[13px] text-ink">
            <span>{notice.text}</span>
            {notice.signalId ? (
              <Link
                href={`/w/${workspaceId}/projects/${projectId}/impact/${notice.signalId}`}
                className="font-mono text-[11px] uppercase text-impact underline"
              >
                Open review →
              </Link>
            ) : null}
          </div>
        ) : null}
        {error ? (
          <div
            role="alert"
            className="mx-5 mb-3 border border-risk/30 bg-risk-tint p-3 text-[13px] text-risk"
          >
            {error}
          </div>
        ) : null}

        <form
          onSubmit={sendMessage}
          className="flex flex-col gap-2 border-t border-rule bg-[#F6F8F5] p-4 sm:flex-row"
        >
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder='Post an update (try "If the API slips to Tuesday, what breaks?" or a delay report)'
            aria-label="Message text"
            className="min-h-[44px] flex-1 border border-outline bg-paper px-3 text-[14px] text-ink"
          />
          <PrimaryButton type="submit" disabled={sending || !text.trim()}>
            {sending ? "Posting…" : "Post message"}
          </PrimaryButton>
        </form>
      </section>
    </div>
  );
}
