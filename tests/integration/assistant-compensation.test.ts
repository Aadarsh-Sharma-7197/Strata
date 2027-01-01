// @vitest-environment node
import { it, expect, vi } from "vitest";
import { apply, empty, type Action } from "../../apps/web/src/lib/team";
import { restoreChange, type Inverse } from "../../apps/web/src/lib/assistant-operations";
import { POST } from "../../apps/web/src/app/api/workspaces/[workspaceId]/intelligence/route";
const state = vi.hoisted(() => ({ read: vi.fn(), write: vi.fn(), find: vi.fn(), log: vi.fn() }));
const actor = { id: "lead", name: "Lead", role: "owner" };
vi.mock("@/lib/real-auth", () => ({ getAuthenticatedUser: async () => actor }));
vi.mock("@/lib/board-server", () => ({
  access: async () => ({ members: [actor], workspace: { timezone: "UTC" } }),
  readData: state.read,
  writeData: state.write,
}));
vi.mock("@strata/db", () => ({
  getMongoDb: async () => ({
    collection: () => ({
      findOne: state.find,
      updateOne: async () => ({ matchedCount: 1 }),
      insertOne: async () => ({}),
    }),
  }),
}));
vi.mock("@/lib/run-ledger", () => ({
  tracked: async (
    _w: string,
    _u: string,
    op: string,
    execute: (id: string) => Promise<unknown>,
  ) => {
    state.log(op);
    return execute("verified-run");
  },
}));
vi.mock("@/lib/usage", () => ({ allow: async () => true }));
vi.mock("@/lib/semantic", () => ({}));
vi.mock("@/lib/api-utils", () => ({
  jsonError: (e: unknown) => {
    throw e;
  },
}));
it.each([false, true])(
  "compensates a failed verification only on its own revision (concurrent update %s)",
  async (concurrent) => {
    vi.clearAllMocks();
    const d = empty();
    const project = apply(d, { kind: "project", title: "Sample" }, actor, [actor]);
    apply(d, { kind: "task", project, title: "Test API" }, actor, [actor]);
    const before = structuredClone(d);
    const key = crypto.randomUUID();
    state.find.mockResolvedValue({
      _id: key,
      version: d.version,
      edit: {
        question: { project, text: "Mark Test API done" },
        summary: "STR-1 Test API · status · To do → Done",
      },
    });
    state.read.mockImplementation(async () => structuredClone(d));
    state.write.mockImplementation(
      async (
        _w: string,
        _u: string,
        a: Action | { kind: "assistantUndo"; undo: Inverse },
        v: number,
        check?: (d: typeof before, id: string) => boolean,
      ) => {
        expect(v).toBe(d.version);
        if (a.kind === "assistantUndo") {
          restoreChange(d, a.undo, actor, [actor]);
          return { data: d };
        }
        const created = apply(d, a, actor, [actor]);
        expect(check?.(d, created)).toBe(true);
        d.history[0]!.id = "verified-run";
        // Fault injection on the persisted copy only.
        d.tasks[0]!.status = "Blocked";
        if (concurrent) d.version++;
        return { data: d, created };
      },
    );
    const response = await POST(
      new Request("http://localhost", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ op: "confirm", key, choice: "Edit" }),
      }),
      { params: Promise.resolve({ workspaceId: "workspace" }) },
    );
    expect(response.status).toBe(409);
    expect(state.write).toHaveBeenCalledTimes(concurrent ? 1 : 2);
    if (concurrent) expect(d.tasks[0]?.status).toBe("Blocked");
    else {
      expect(d.tasks).toEqual(before.tasks);
      expect(state.log).toHaveBeenCalledWith("Assistant · Verification rollback");
    }
  },
);
