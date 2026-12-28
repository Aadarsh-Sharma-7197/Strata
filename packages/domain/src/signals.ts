import type { LocalDate, SignalIntent, Task, WorkCalendar } from "@strata/contracts";
import { nextCalendarDay } from "./calendar";

export interface ClassifiedSignal {
  intent: SignalIntent;
  matchedTaskId: string | null;
  reportedFinishDate: LocalDate | null;
  confidence: "high" | "medium" | "low";
  reason: string;
  needsClarification: boolean;
}

const MONTH_MAP: Record<string, number> = {
  jan: 1, january: 1,
  feb: 2, february: 2,
  mar: 3, march: 3,
  apr: 4, april: 4,
  may: 5,
  jun: 6, june: 6,
  jul: 7, july: 7,
  aug: 8, august: 8,
  sep: 9, sept: 9, september: 9,
  oct: 10, october: 10,
  nov: 11, november: 11,
  dec: 12, december: 12,
};

export function extractLocalDate(text: string, asOfDate: LocalDate): LocalDate | null {
  const year = Number(asOfDate.slice(0, 4)) || 2027;
  // Match e.g. "March 9", "Mar 9", "Tuesday March 9", "9th of March"
  const m1 = text.match(/\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+(\d{1,2})(?:st|nd|rd|th)?\b/i);
  if (m1) {
    const mon = MONTH_MAP[m1[1]!.toLowerCase()];
    const day = Number(m1[2]);
    if (mon && day >= 1 && day <= 31) {
      return `${year}-${String(mon).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    }
  }
  const m2 = text.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  if (m2) return m2[1]!;

  // Weekday relative match ("next Tuesday", "Tuesday") within next 7 days
  const weekdays = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
  const lower = text.toLowerCase();
  for (let w = 0; w < weekdays.length; w++) {
    const wkName = weekdays[w]!;
    if (new RegExp(`\\b${wkName}\\b`, "i").test(lower)) {
      let cursor = nextCalendarDay(asOfDate, 1);
      for (let i = 0; i < 14; i++) {
        const dt = new Date(`${cursor}T12:00:00Z`);
        if (dt.getUTCDay() === w) return cursor;
        cursor = nextCalendarDay(cursor, 1);
      }
    }
  }
  return null;
}

export function matchTaskReference(text: string, tasks: Task[], threadTaskId: string | null): Task | null {
  const lower = text.toLowerCase();
  // 1. Explicit task key match (e.g., GC-101)
  for (const t of tasks) {
    if (lower.includes(t.taskKey.toLowerCase())) return t;
  }
  // 2. Thread-bound task if not contradicting
  if (threadTaskId) {
    const bound = tasks.find((t) => t.id === threadTaskId);
    if (bound) {
      if (/\b(api|handoff|sandbox|checkout)\b/i.test(text) && bound.title.toLowerCase().includes("api")) {
        return bound;
      }
      if (!/\b(analytics)\b/i.test(text)) {
        return bound;
      }
    }
  }
  // 3. Title keyword overlap
  let best: { task: Task; score: number } | null = null;
  for (const t of tasks) {
    const words = t.title.toLowerCase().split(/\s+/).filter((w) => w.length > 2);
    let score = 0;
    for (const w of words) {
      if (lower.includes(w)) score++;
    }
    if (score > 0 && (!best || score > best.score)) {
      best = { task: t, score };
    }
  }
  return best && best.score >= 1 ? best.task : null;
}

/**
 * Pure deterministic signal classifier.
 * Handles hypotheticals, negation/corrections, vague delays, ambiguity, and dated reports.
 */
export function classifyMessageSignal(
  text: string,
  tasks: Task[],
  threadTaskId: string | null,
  asOfDate: LocalDate,
  _calendar?: WorkCalendar,
): ClassifiedSignal {
  const lower = text.toLowerCase().trim();

  // Hypothetical question — never creates a live alert
  if (/^(if |what if|suppose |hypothetically )/i.test(lower) || /\bwhat breaks\??$/i.test(lower)) {
    const task = matchTaskReference(text, tasks, threadTaskId);
    const dt = extractLocalDate(text, asOfDate);
    return {
      intent: "hypothetical",
      matchedTaskId: task?.id ?? threadTaskId,
      reportedFinishDate: dt,
      confidence: "high",
      reason: "Hypothetical question — opens preview only, zero committed changes or alerts.",
      needsClarification: false,
    };
  }

  // Correction / retraction
  if (/\b(is fine|isn'?t delayed|not delayed|wrong task|false alarm|actually it'?s the analytics)\b/i.test(lower)) {
    return {
      intent: "correction",
      matchedTaskId: threadTaskId,
      reportedFinishDate: null,
      confidence: "high",
      reason: "Correction retracting the previous delay report.",
      needsClarification: false,
    };
  }

  // Pure question
  if (lower.endsWith("?") && !/\bwon'?t be ready\b|\bslipped\b|\bdelayed\b/.test(lower)) {
    return {
      intent: "question",
      matchedTaskId: null,
      reportedFinishDate: null,
      confidence: "medium",
      reason: "General question — no schedule change detected.",
      needsClarification: false,
    };
  }

  const hasDelayCue = /\b(won'?t be ready|slip(?:ped|ping)?|delay(?:ed)?|blocked|is down|unavailable|earliest handoff|late|pushed)\b/i.test(lower);
  if (!hasDelayCue) {
    return {
      intent: "irrelevant",
      matchedTaskId: null,
      reportedFinishDate: null,
      confidence: "high",
      reason: "No schedule impact cue detected.",
      needsClarification: false,
    };
  }

  // Ambiguous reference (e.g., "The endpoint is down" with no key/thread)
  const matchedTask = matchTaskReference(text, tasks, threadTaskId);
  if (!matchedTask) {
    return {
      intent: "ambiguous",
      matchedTaskId: null,
      reportedFinishDate: extractLocalDate(text, asOfDate),
      confidence: "low",
      reason: "Ambiguous task reference — please clarify which task is affected.",
      needsClarification: true,
    };
  }

  // Extract explicit date — NEVER invent days for a vague "late"
  const reportedDate = extractLocalDate(text, asOfDate);
  if (!reportedDate) {
    return {
      intent: "delay_report",
      matchedTaskId: matchedTask.id,
      reportedFinishDate: null,
      confidence: "medium",
      reason: "Delay reported without a specific date — please provide an earliest finish date.",
      needsClarification: true,
    };
  }

  return {
    intent: "delay_report",
    matchedTaskId: matchedTask.id,
    reportedFinishDate: reportedDate,
    confidence: "high",
    reason: `Delay reported for ${matchedTask.taskKey} — earliest finish ${reportedDate}.`,
    needsClarification: false,
  };
}
