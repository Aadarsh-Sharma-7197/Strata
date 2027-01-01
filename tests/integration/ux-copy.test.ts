import { describe, expect, it } from "vitest";
import {
  describeExternalUrl,
  humanActionStatus,
  humanAiMode,
  humanDocKind,
  humanFieldName,
  humanIntegrationStatus,
  humanNotificationKind,
  humanNotificationState,
  humanOperation,
  humanOutcome,
  humanProposalStatus,
  humanResourceType,
  humanRole,
  humanScope,
  humanTaskStatus,
  humanTimezone,
  humanizeError,
} from "../../apps/web/src/lib/ux-copy";

describe("ux-copy helpers", () => {
  it("maps internal enums to plain English labels", () => {
    expect(humanTaskStatus("in_progress")).toBe("In progress");
    expect(humanProposalStatus("awaiting_review")).toBe("Needs review");
    expect(humanProposalStatus("applied")).toBe("Changes applied");
    expect(humanResourceType("doc")).toBe("Document");
    expect(humanRole("owner")).toBe("Workspace owner");
    expect(humanOperation("proposal.approved")).toBe("Approved schedule change");
    expect(humanOutcome("applied")).toBe("Completed");
    expect(humanOutcome("denied")).toBe("Permission needed");
    expect(humanDocKind("runbook")).toBe("Runbook");
    expect(humanActionStatus("reused")).toBe("Linked to existing task");
    expect(humanFieldName("committedFinish")).toBe("Deadline");
    expect(humanIntegrationStatus("connected_sample")).toBe("Sample data");
    expect(humanScope("calendar.events.readonly")).toBe("View upcoming events");
    expect(humanNotificationState("unread")).toBe("New");
    expect(humanNotificationKind("risk")).toBe("Schedule alerts");
    expect(humanAiMode("fixture")).toBe("Sample mode");
    expect(humanTimezone("America/New_York")).toBe("Eastern Time");
  });

  it("humanizes HTTP codes and strips internal technical error jargon", () => {
    expect(humanizeError("", undefined, 401)).toMatch(/session has expired/i);
    expect(humanizeError("", undefined, 403)).toMatch(/permission/i);
    expect(humanizeError("", undefined, 404)).toMatch(/couldn't find/i);
    expect(humanizeError("", undefined, 409)).toMatch(/updated this item/i);
    expect(humanizeError("", undefined, 429)).toMatch(/usage limit/i);
    expect(humanizeError("MongoDB ObjectId mutation crash", "Fallback copy")).toBe("Fallback copy");
    expect(humanizeError("Provider unavailable: gemini api key missing")).toMatch(
      /temporarily unavailable/i,
    );
    expect(humanizeError("TypeError: Failed to fetch")).toMatch(/offline/i);
  });

  it("describes safe external URLs cleanly and rejects unsafe protocols", () => {
    expect(describeExternalUrl("https://github.com/acme/strata/pull/42")).toEqual({
      label: "acme/strata Pull Request #42",
      domain: "github.com",
      platform: "github",
      safeUrl: "https://github.com/acme/strata/pull/42",
    });
    expect(describeExternalUrl("https://drive.google.com/file/d/123")).toMatchObject({
      label: "Google Drive file",
      domain: "drive.google.com",
      platform: "drive",
    });
    expect(describeExternalUrl("javascript:alert(1)").safeUrl).toBeNull();
  });
});
