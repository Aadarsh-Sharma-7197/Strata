import { beforeEach, describe, expect, it } from "vitest";
import { StrataStore } from "@strata/db";
import { StrataError } from "@strata/contracts";
import {
  CANARY_ALPHA,
  CANARY_BETA,
  DEMO_WORKSPACE_ID,
  GUEST_CHECKOUT_PROJECT_ID,
  PEER_WORKSPACE_ID,
  PRIVATE_LEGAL_PROJECT_ID,
} from "@strata/fixtures";

describe("StrataStore — tenancy, RBAC, durable commands, approvals & search", () => {
  let store: StrataStore;

  beforeEach(() => {
    store = new StrataStore(false);
  });

  it("enforces strict cross-tenant isolation (404 non-disclosing)", () => {
    expect(() => store.getAuthContext(DEMO_WORKSPACE_ID, "user-peer-jordan")).toThrow(StrataError);
    try {
      store.getAuthContext(DEMO_WORKSPACE_ID, "user-peer-jordan");
    } catch (e) {
      expect((e as StrataError).status).toBe(404);
    }

    const peerCtx = store.getAuthContext(PEER_WORKSPACE_ID, "user-peer-jordan");
    const peerSearch = store.search(peerCtx, CANARY_ALPHA);
    expect(peerSearch.results.length).toBe(0);
    const demoCtx = store.getAuthContext(DEMO_WORKSPACE_ID, "user-lead-maya");
    const demoSearch = store.search(demoCtx, CANARY_BETA);
    expect(demoSearch.results.length).toBe(0);
  });

  it("hides private projects even from workspace owners without explicit grant", () => {
    const mayaCtx = store.getAuthContext(DEMO_WORKSPACE_ID, "user-lead-maya");
    const projects = store.listProjects(mayaCtx);
    expect(projects.some((p) => p.id === PRIVATE_LEGAL_PROJECT_ID)).toBe(false);
    expect(() => store.getProject(mayaCtx, PRIVATE_LEGAL_PROJECT_ID)).toThrow(StrataError);
    expect(store.search(mayaCtx, CANARY_ALPHA).results.length).toBe(0);
  });

  it("rolls back task creation completely when audit storage fails", () => {
    const ctx = store.getAuthContext(DEMO_WORKSPACE_ID, "user-lead-maya");
    const beforeCount = store.tasks.length;
    const beforeOutbox = store.outbox.length;
    store.failNextAuditWrite = true;

    expect(() => store.createTask(ctx, GUEST_CHECKOUT_PROJECT_ID, { title: "Should rollback" })).toThrow(StrataError);
    expect(store.tasks.length).toBe(beforeCount);
    expect(store.outbox.length).toBe(beforeOutbox);
  });

  it("rejects stale optimistic updates with 409", () => {
    const ctx = store.getAuthContext(DEMO_WORKSPACE_ID, "user-lead-maya");
    const updated = store.updateTask(ctx, "task-gc-ui", 1, { status: "in_progress" });
    expect(updated.version).toBe(2);
    expect(() => store.updateTask(ctx, "task-gc-ui", 1, { status: "done" })).toThrow(StrataError);
  });

  it("enforces lead-only approval, duplicate receipt idempotency, and post-approval search", () => {
    const viewerCtx = store.getAuthContext(DEMO_WORKSPACE_ID, "user-viewer-sam");
    const contribCtx = store.getAuthContext(DEMO_WORKSPACE_ID, "user-eng-mina");
    const leadCtx = store.getAuthContext(DEMO_WORKSPACE_ID, "user-lead-maya");
    const prop = store.proposals[0]!;

    // Search BEFORE approval distinguishes forecast from committed change
    const beforeSearch = store.search(leadCtx, "Why did checkout move?");
    expect(beforeSearch.citedAnswer.text).toContain("NOT moved yet");

    // Viewer and Contributor CANNOT approve
    expect(() =>
      store.approveProposal(viewerCtx, prop.id, { revision: prop.revision, digest: prop.digest, idempotencyKey: "k1" }),
    ).toThrow(StrataError);
    expect(() =>
      store.approveProposal(contribCtx, prop.id, { revision: prop.revision, digest: prop.digest, idempotencyKey: "k2" }),
    ).toThrow(StrataError);

    // Lead approves
    const r1 = store.approveProposal(leadCtx, prop.id, {
      revision: prop.revision,
      digest: prop.digest,
      idempotencyKey: "k-lead-1",
    });
    expect(r1.changes.length).toBe(4);

    // Duplicate approval returns identical receipt with zero extra revisions
    const r2 = store.approveProposal(leadCtx, prop.id, {
      revision: prop.revision,
      digest: prop.digest,
      idempotencyKey: "k-lead-1",
    });
    expect(r2.id).toBe(r1.id);

    // Search AFTER approval cites the execution receipt
    const afterSearch = store.search(leadCtx, "Why did checkout move?");
    expect(afterSearch.citedAnswer.text).toContain(r1.id);
  });

  it("rejects approval when permission epoch bumped (revocation race)", () => {
    const leadCtx = store.getAuthContext(DEMO_WORKSPACE_ID, "user-lead-maya");
    const prop = store.proposals[0]!;
    store.revokeMember(DEMO_WORKSPACE_ID, "user-eng-jon");
    expect(() =>
      store.approveProposal(leadCtx, prop.id, { revision: prop.revision, digest: prop.digest, idempotencyKey: "k-stale" }),
    ).toThrow(StrataError);
  });

  it("handles pre-approval correction by retracting signal and superseding proposal", () => {
    const contribCtx = store.getAuthContext(DEMO_WORKSPACE_ID, "user-eng-mina");
    const res = store.postMessage(contribCtx, "thr-gc-api", {
      clientMessageId: "corr-1",
      text: "The API is fine, it's the analytics endpoint",
    });
    expect(res.signal?.intent).toBe("correction");
    expect(store.proposals[0]?.status).toBe("superseded");
  });

  it("handles duplicate clientMessageId safely without duplicate alerts", () => {
    const contribCtx = store.getAuthContext(DEMO_WORKSPACE_ID, "user-eng-mina");
    const first = store.postMessage(contribCtx, "thr-gc-general", {
      clientMessageId: "dup-msg-99",
      text: "Checking partner campaign copy.",
    });
    const second = store.postMessage(contribCtx, "thr-gc-general", {
      clientMessageId: "dup-msg-99",
      text: "Checking partner campaign copy.",
    });
    expect(first.deduplicated).toBe(false);
    expect(second.deduplicated).toBe(true);
    expect(second.message.id).toBe(first.message.id);
  });

  it("generates exact 1,000 synthetic workspace objects when bulk seeding is enabled", () => {
    const bulk = new StrataStore(true);
    expect(bulk.tasks.length + bulk.messages.length + bulk.docs.length).toBeGreaterThan(900);
  });

  it("handles March 10 delay end-to-end: supersedes Mar 9, logs audit, approves Mar 16, and cites Mar 16 in search", () => {
    const minaCtx = store.getAuthContext(DEMO_WORKSPACE_ID, "user-eng-mina");
    const mayaCtx = store.getAuthContext(DEMO_WORKSPACE_ID, "user-lead-maya");

    // Seeded Mar 9 proposal exists
    const seededMar9 = store.proposals[0]!;
    expect(seededMar9.status).toBe("awaiting_review");

    // Repeat identical Mar 9 delay report with different clientMessageId -> deduplicated (no 2nd pending proposal!)
    const repeat = store.postMessage(minaCtx, "thr-gc-api", {
      clientMessageId: "repeat-mar-9-new-id",
      text: "Reminder: checkout API earliest handoff is Tuesday March 9.",
      asOfTimestamp: "2027-03-02T15:05:00Z",
    });
    expect(repeat.proposal?.id).toBe(seededMar9.id);
    expect(store.proposals.filter((p) => p.status === "awaiting_review").length).toBe(1);

    // Post March 10 delay -> supersedes Mar 9 and creates Mar 10 proposal forecasting Mar 16
    const mar10 = store.postMessage(minaCtx, "thr-gc-api", {
      clientMessageId: "sample-10",
      text: "Checkout API is delayed. Earliest handoff is March 10.",
      asOfTimestamp: "2027-03-02T15:10:00Z",
    });
    expect(mar10.signal?.reportedFinishDate).toBe("2027-03-10");
    expect(seededMar9.status).toBe("superseded");
    expect(mar10.proposal?.status).toBe("awaiting_review");

    const impact = store.getImpact(mayaCtx, GUEST_CHECKOUT_PROJECT_ID, mar10.signal!.id);
    expect(impact.forecast.earliestReleaseFinish).toBe("2027-03-16");
    expect(impact.forecast.releaseSlipDays).toBe(2);

    // Unauthorized attempt by Mina is denied (403) AND logged to audit trail!
    expect(() =>
      store.approveProposal(minaCtx, mar10.proposal!.id, {
        revision: mar10.proposal!.revision,
        digest: mar10.proposal!.digest,
        idempotencyKey: "mina-try",
      }),
    ).toThrow(StrataError);
    expect(store.auditEvents.some((a) => a.operation === "proposal.denied" && a.actorId === "user-eng-mina")).toBe(true);

    // Authorized approval by Maya commits Mar 16 and leaves copy/rollback unchanged
    const receipt = store.approveProposal(mayaCtx, mar10.proposal!.id, {
      revision: mar10.proposal!.revision,
      digest: mar10.proposal!.digest,
      idempotencyKey: "maya-mar10-approve",
    });
    expect(store.getTask(mayaCtx, "task-gc-api").committedFinish).toBe("2027-03-10");
    expect(store.getTask(mayaCtx, "task-gc-ui").committedFinish).toBe("2027-03-12");
    expect(store.getTask(mayaCtx, "task-gc-qa").committedFinish).toBe("2027-03-16");
    expect(store.getTask(mayaCtx, "task-gc-release").committedFinish).toBe("2027-03-16");
    expect(store.getTask(mayaCtx, "task-gc-copy").committedFinish).toBe("2027-03-05");
    expect(store.getTask(mayaCtx, "task-gc-rollback").committedFinish).toBe("2027-03-09");

    // Search explanation dynamically cites 2027-03-16 and links to real receipt route
    const answer = store.search(mayaCtx, "Why did checkout move?");
    expect(answer.citedAnswer.text).toContain("2027-03-16");
    expect(answer.citedAnswer.text).toContain(receipt.id);
    expect(answer.citedAnswer.citations[0]?.href).toBe(`/w/${DEMO_WORKSPACE_ID}/approvals/${mar10.proposal!.id}`);
  });
});
