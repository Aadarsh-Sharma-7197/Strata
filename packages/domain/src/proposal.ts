import type { Proposal, ProposalItem } from "@strata/contracts";

/**
 * Pure deterministic digest (FNV-1a 64-bit hex pair) so it runs identically
 * in Node.js and browser bundles without importing Node crypto.
 */
export function computeProposalDigest(input: {
  workspaceId: string;
  projectId: string;
  revision: number;
  graphVersion: number;
  calendarVersion: number;
  permissionEpoch: number;
  items: ProposalItem[];
}): string {
  const canonical = JSON.stringify({
    w: input.workspaceId,
    p: input.projectId,
    r: input.revision,
    g: input.graphVersion,
    c: input.calendarVersion,
    e: input.permissionEpoch,
    i: input.items.map((item) => ({
      id: item.id,
      kind: item.kind,
      targetId: item.targetId,
      field: item.field,
      oldValue: item.oldValue,
      newValue: item.newValue,
      expectedVersion: item.expectedVersion,
    })),
  });

  let h1 = 0x811c9dc5;
  let h2 = 0xcbf29ce4;
  for (let i = 0; i < canonical.length; i++) {
    const ch = canonical.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + (i & 0xff);
    h2 = Math.imul(h2, 0x01000193);
  }
  return `dig_${(h1 >>> 0).toString(16).padStart(8, "0")}${(h2 >>> 0).toString(16).padStart(8, "0")}`;
}

export function isProposalExpired(proposal: Pick<Proposal, "expiresAt">, nowIso: string): boolean {
  return nowIso >= proposal.expiresAt;
}

export function checkProposalStaleness(
  proposal: Proposal,
  currentGraphVersion: number,
  currentCalendarVersion: number,
  currentPermissionEpoch: number,
  currentTaskVersions: Map<string, number>,
  nowIso: string,
): { stale: boolean; reason: string | null } {
  if (isProposalExpired(proposal, nowIso)) {
    return { stale: true, reason: "Proposal expired (24-hour review window elapsed)." };
  }
  if (proposal.graphVersion !== currentGraphVersion) {
    return { stale: true, reason: "Project dependency graph changed since this review was created." };
  }
  if (proposal.calendarVersion !== currentCalendarVersion) {
    return { stale: true, reason: "Project working calendar changed since this review was created." };
  }
  if (proposal.permissionEpoch !== currentPermissionEpoch) {
    return { stale: true, reason: "Workspace permissions changed during review." };
  }
  for (const item of proposal.items) {
    if (item.targetId && item.expectedVersion !== null) {
      const actual = currentTaskVersions.get(item.targetId);
      if (actual === undefined || actual !== item.expectedVersion) {
        return {
          stale: true,
          reason: `Task ${item.taskKey ?? item.targetId} was modified since this proposal was generated.`,
        };
      }
    }
  }
  return { stale: false, reason: null };
}
