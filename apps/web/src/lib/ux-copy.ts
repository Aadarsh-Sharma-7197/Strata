/**
 * Centralized product vocabulary, plain-English label formatters,
 * error humanization, and safe URL description helpers.
 *
 * Ordinary UI components should import from here rather than rendering
 * raw internal enums, dot-notation operations, timezone slugs, HTTP codes,
 * package names, or internal identifiers.
 */

export function humanTaskStatus(status: string): string {
  switch (status) {
    case "planned":
      return "Planned";
    case "in_progress":
      return "In progress";
    case "in_review":
      return "In review";
    case "done":
      return "Done";
    case "cancelled":
      return "Cancelled";
    default:
      return status.replace(/[_-]+/g, " ").replace(/^\w/, (c) => c.toUpperCase());
  }
}

export function humanProposalStatus(status: string): string {
  switch (status) {
    case "awaiting_review":
      return "Needs review";
    case "applied":
      return "Changes applied";
    case "rejected":
      return "Not applied";
    case "superseded":
      return "Replaced";
    case "expired":
      return "Expired";
    default:
      return status.replace(/[_-]+/g, " ").replace(/^\w/, (c) => c.toUpperCase());
  }
}

export function humanResourceType(type: string): string {
  switch (type) {
    case "task":
      return "Task";
    case "project":
      return "Project";
    case "doc":
    case "document":
      return "Document";
    case "meeting":
      return "Meeting";
    case "decision":
      return "Decision";
    case "message":
      return "Message";
    case "signal":
      return "Delay alert";
    case "proposal":
      return "Suggested change";
    default:
      return type.replace(/[_-]+/g, " ").replace(/^\w/, (c) => c.toUpperCase());
  }
}

export function humanRole(role: string): string {
  switch (role) {
    case "owner":
      return "Workspace owner";
    case "admin":
      return "Admin";
    case "lead":
      return "Project lead";
    case "contributor":
      return "Contributor";
    case "member":
      return "Team member";
    case "viewer":
      return "Viewer";
    default:
      return role.replace(/[_-]+/g, " ").replace(/^\w/, (c) => c.toUpperCase());
  }
}

export function humanOperation(op: string): string {
  const map: Record<string, string> = {
    "proposal.approved": "Approved schedule change",
    "proposal.applied": "Applied schedule change",
    "proposal.rejected": "Kept original dates",
    "proposal.denied": "Change blocked — permission needed",
    "proposal.created": "Suggested schedule change",
    "proposal.superseded": "Replaced older suggestion",
    "task.created": "Created task",
    "task.updated": "Updated task",
    "task.deleted": "Removed task",
    "dependency.created": "Connected two tasks",
    "dependency.added": "Connected two tasks",
    "dependency.removed": "Disconnected tasks",
    "message.posted": "Posted discussion update",
    "message.created": "Posted discussion update",
    "signal.detected": "Detected potential delay",
    "baseline.approved": "Approved original schedule",
    "plan.drafted": "Drafted project plan",
    "decision.recorded": "Recorded team decision",
    "meeting.imported": "Saved meeting notes",
    "doc.updated": "Updated document",
    "board.save": "Saved workspace update",
    "message.delay": "Checked message for delays",
    "ai.draft": "Drafted plan with AI",
    "ai.question": "Answered workspace question",
    "ai.summary": "Created weekly summary",
    "ai.transcribe": "Transcribed meeting audio",
    "search.vector": "Searched by meaning",
    "search.index": "Updated search index",
    "review.approve": "Approved suggested dates",
    "review.reject": "Kept current dates",
    "review.revise": "Updated suggested date",
    "invite.created": "Created team invitation",
  };
  if (map[op]) return map[op];
  return op
    .replace(/[._-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^\w/, (c) => c.toUpperCase());
}

export function humanOutcome(outcome: string): string {
  switch (outcome.toLowerCase()) {
    case "applied":
    case "ok":
    case "completed":
    case "succeeded":
      return "Completed";
    case "denied":
      return "Permission needed";
    case "failed":
    case "error":
      return "Couldn't finish";
    case "pending":
    case "awaiting_review":
      return "Waiting for review";
    case "rejected":
      return "Declined";
    case "superseded":
      return "Replaced";
    case "skipped":
      return "Skipped";
    default:
      return outcome.replace(/[_-]+/g, " ").replace(/^\w/, (c) => c.toUpperCase());
  }
}

export function humanDocKind(kind: string): string {
  switch (kind) {
    case "runbook":
      return "Runbook";
    case "spec":
      return "Spec";
    case "brief":
      return "Brief";
    case "note":
    case "notes":
      return "Notes";
    case "decision":
      return "Decision";
    case "guide":
      return "Guide";
    default:
      return kind.replace(/[_-]+/g, " ").replace(/^\w/, (c) => c.toUpperCase());
  }
}

export function humanActionStatus(status: string): string {
  switch (status) {
    case "reused":
      return "Linked to existing task";
    case "pending":
      return "Ready to review";
    case "created":
      return "Task created";
    case "dismissed":
      return "Dismissed";
    default:
      return status.replace(/[_-]+/g, " ").replace(/^\w/, (c) => c.toUpperCase());
  }
}

export function humanConfidence(conf: string): string {
  switch (conf.toLowerCase()) {
    case "high":
      return "Clear match";
    case "medium":
      return "Likely match";
    case "low":
      return "Needs a check";
    default:
      return conf;
  }
}

export function humanMeetingSource(kind: string): string {
  switch (kind) {
    case "paste":
    case "transcript":
      return "Meeting notes";
    case "audio":
    case "recording":
      return "Audio recording";
    case "calendar":
    case "ics":
      return "Calendar import";
    default:
      return "Meeting notes";
  }
}

export function humanFieldName(field: string): string {
  switch (field) {
    case "committedFinish":
    case "due":
      return "Deadline";
    case "committedStart":
      return "Start date";
    case "ownerId":
    case "owner":
      return "Owner";
    case "status":
      return "Status";
    case "title":
      return "Title";
    default:
      return field
        .replace(/([a-z])([A-Z])/g, "$1 $2")
        .replace(/[_-]+/g, " ")
        .replace(/^\w/, (c) => c.toUpperCase());
  }
}

export function humanIntegrationStatus(status: string): string {
  switch (status) {
    case "connected":
    case "connected_live":
      return "Connected";
    case "connected_sample":
      return "Sample data";
    case "disconnected":
    case "not_connected":
      return "Not connected";
    case "expired":
      return "Needs reconnection";
    case "error":
      return "Needs attention";
    default:
      return status.replace(/[_-]+/g, " ").replace(/^\w/, (c) => c.toUpperCase());
  }
}

export function humanScope(scope: string): string {
  const map: Record<string, string> = {
    "repo:read": "Read repositories",
    "pull_requests:read": "Read pull requests",
    "commits:read": "Read recent commits",
    "calendar.events.readonly": "View upcoming events",
    "calendar:read": "View upcoming events",
    "gmail.readonly": "Read selected messages",
    "eml:manual": "Manual file import",
  };
  if (map[scope]) return map[scope];
  return scope
    .replace(/[:._-]+/g, " ")
    .replace(/\breadonly\b/gi, "view only")
    .trim()
    .replace(/^\w/, (c) => c.toUpperCase());
}

export function humanNotificationState(state: string): string {
  switch (state) {
    case "unread":
      return "New";
    case "read":
      return "Seen";
    case "resolved":
      return "Resolved";
    case "active":
      return "Active";
    default:
      return state.replace(/[_-]+/g, " ").replace(/^\w/, (c) => c.toUpperCase());
  }
}

export function humanNotificationKind(kind: string): string {
  switch (kind) {
    case "risk":
      return "Schedule alerts";
    case "deadline":
      return "Deadlines";
    case "mention":
      return "Mentions";
    case "approval":
      return "Approvals";
    case "activity":
      return "Activity";
    default:
      return kind.replace(/[_-]+/g, " ").replace(/^\w/, (c) => c.toUpperCase());
  }
}

export function humanAiMode(mode: string): string {
  switch (mode) {
    case "live":
      return "Live AI";
    case "fixture":
    case "sample":
      return "Sample mode";
    case "disabled":
    case "off":
      return "Manual only";
    default:
      return "Standard";
  }
}

export function humanTimezone(tz: string): string {
  const map: Record<string, string> = {
    "America/New_York": "Eastern Time",
    "America/Chicago": "Central Time",
    "America/Denver": "Mountain Time",
    "America/Los_Angeles": "Pacific Time",
    "Asia/Kolkata": "India Standard Time",
    "Europe/London": "London Time",
    "Europe/Berlin": "Central European Time",
    "Asia/Tokyo": "Japan Time",
    UTC: "Coordinated Universal Time",
  };
  return map[tz] ?? tz.replace(/_/g, " ").split("/").pop() ?? tz;
}

export function humanTimestamp(iso: string, timezone?: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso.slice(0, 10);
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    ...(timezone ? { timeZone: timezone } : {}),
  }).format(date);
}

export function humanDate(value: string | null | undefined, includeWeekday = false): string {
  if (!value) return "No date";
  const normalized = value.length === 10 ? `${value}T12:00:00Z` : value;
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-US", {
    ...(includeWeekday ? { weekday: "short" } : {}),
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export function humanizeError(
  error: unknown,
  fallback = "We couldn't finish this action. Please try again.",
  status?: number,
): string {
  if (status === 401) return "Your session has expired. Sign in again to continue.";
  if (status === 403) return "You don't have permission to make this change.";
  if (status === 404) return "We couldn't find this item. It may have been moved or removed.";
  if (status === 409)
    return "Someone updated this item while you were editing it. Review the latest version before continuing.";
  if (status === 429)
    return "You've reached the current AI usage limit. You can continue manually and try again later.";
  if (status === 503)
    return "This feature is temporarily unavailable. You can continue working manually.";

  const raw =
    typeof error === "string"
      ? error
      : error instanceof Error
        ? error.message
        : "";

  if (!raw) return fallback;

  if (/offline|network|failed to fetch|load failed|enotfound|econn/i.test(raw)) {
    return "You're offline. Check your connection and try again.";
  }
  if (/unauthori[sz]ed|session expired|not authenticated/i.test(raw)) {
    return "Your session has expired. Sign in again to continue.";
  }
  if (/forbidden|insufficient permission|not allowed/i.test(raw)) {
    return "You don't have permission to make this change.";
  }
  if (/quota|rate limit|429/i.test(raw)) {
    return "AI assistance is temporarily unavailable due to usage limits. You can continue manually.";
  }
  if (/provider unavailable|gemini|model|api key|not configured/i.test(raw)) {
    return "AI assistance is temporarily unavailable. You can continue manually.";
  }
  if (/stale|conflict|version mismatch|409/i.test(raw)) {
    return "Someone updated this item while you were editing it. Refresh to see the latest version.";
  }
  if (/mutation|objectid|mongodb|stack|json|syntaxerror|typeerror|undefined|null/i.test(raw)) {
    return fallback;
  }
  if (raw.length > 180) return fallback;
  return raw;
}

export interface DescribedExternalLink {
  label: string;
  domain: string;
  platform: "github" | "drive" | "calendar" | "docs" | "web";
  safeUrl: string | null;
}

export function describeExternalUrl(raw: string, fallbackTitle?: string): DescribedExternalLink {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return { label: fallbackTitle || "External link", domain: "", platform: "web", safeUrl: null };
    }
    const host = parsed.hostname.replace(/^www\./, "").toLowerCase();
    const parts = parsed.pathname.split("/").filter(Boolean);

    if (host === "github.com") {
      if (parts.length >= 4 && parts[2] === "pull") {
        return {
          label: fallbackTitle || `${parts[0]}/${parts[1]} Pull Request #${parts[3]}`,
          domain: "github.com",
          platform: "github",
          safeUrl: parsed.toString(),
        };
      }
      if (parts.length >= 4 && parts[2] === "issues") {
        return {
          label: fallbackTitle || `${parts[0]}/${parts[1]} Issue #${parts[3]}`,
          domain: "github.com",
          platform: "github",
          safeUrl: parsed.toString(),
        };
      }
      if (parts.length >= 2) {
        return {
          label: fallbackTitle || `${parts[0]}/${parts[1]}`,
          domain: "github.com",
          platform: "github",
          safeUrl: parsed.toString(),
        };
      }
      return { label: fallbackTitle || "GitHub", domain: "github.com", platform: "github", safeUrl: parsed.toString() };
    }

    if (host.includes("drive.google.com")) {
      return { label: fallbackTitle || "Google Drive file", domain: "drive.google.com", platform: "drive", safeUrl: parsed.toString() };
    }
    if (host.includes("docs.google.com")) {
      return { label: fallbackTitle || "Google Doc", domain: "docs.google.com", platform: "docs", safeUrl: parsed.toString() };
    }
    if (host.includes("calendar.google.com")) {
      return { label: fallbackTitle || "Calendar event", domain: "calendar.google.com", platform: "calendar", safeUrl: parsed.toString() };
    }

    return {
      label: fallbackTitle || `${host} link`,
      domain: host,
      platform: "web",
      safeUrl: parsed.toString(),
    };
  } catch {
    return { label: fallbackTitle || "Link", domain: "", platform: "web", safeUrl: null };
  }
}
