// @vitest-environment node
import { expect, it, vi, afterEach } from "vitest";
import { subscribe } from "../../apps/web/src/components/events";
const create = vi.hoisted(() => vi.fn());
vi.mock("@ably/pubsub-device", () => ({ createClient: create }));
const grant = () => Response.json({ token: "sample", channel: "alpha." + "a".repeat(32) });
afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});
it("refreshes after attachment and reconnect, then closes on revoked membership", async () => {
  const read = vi
    .fn()
    .mockResolvedValueOnce(grant())
    .mockResolvedValueOnce(new Response(null, { status: 403 }));
  vi.stubGlobal("fetch", read);
  const attach = vi.fn(),
    listen = vi.fn(),
    connection = vi.fn(),
    close = vi.fn();
  const channel = { on: attach, subscribe: listen, state: "attached" };
  const get = vi.fn(() => channel);
  create.mockReturnValue({
    channels: { get },
    connection: { on: connection },
    connect: vi.fn(),
    close,
  });
  const status = vi.fn(),
    refresh = vi.fn();
  const stop = subscribe("/board", "alpha", refresh, status);
  try {
    await vi.waitFor(() => expect(listen).toHaveBeenCalledOnce());
    expect(get).toHaveBeenCalledWith("team:alpha." + "a".repeat(32));
    const options = create.mock.calls[0][0];
    expect(options.transports).toEqual(["web_socket"]);
    const done = vi.fn();
    options.authCallback({}, done);
    expect(done).toHaveBeenCalledWith(null, "sample");
    attach.mock.calls.find(([name]) => name === "attached")![1]();
    listen.mock.calls[0][1]();
    connection.mock.calls[0][0]({ current: "disconnected" });
    expect(status).toHaveBeenLastCalledWith(false);
    connection.mock.calls[0][0]({ current: "connected" });
    expect(status).toHaveBeenLastCalledWith(true);
    expect(refresh).toHaveBeenCalledTimes(3);
    options.authCallback({}, done);
    await vi.waitFor(() => expect(close).toHaveBeenCalled());
    expect(status).toHaveBeenLastCalledWith(false);
    refresh.mockClear();
    listen.mock.calls[0][1]();
    expect(refresh).not.toHaveBeenCalled();
  } finally {
    stop();
  }
});
it("does not subscribe using a token from another workspace", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(grant()));
  const status = vi.fn();
  const stop = subscribe("/board", "beta", vi.fn(), status);
  try {
    await vi.waitFor(() => expect(status).toHaveBeenCalledWith(false));
    expect(create).not.toHaveBeenCalled();
  } finally {
    stop();
  }
});
