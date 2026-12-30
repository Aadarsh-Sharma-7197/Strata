// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { heartbeat, online, redisConfigured } from "../../apps/web/src/lib/presence";

beforeEach(() => {
  vi.stubEnv("STRATA_TEST_ISOLATED", "0");
  vi.stubEnv("VERCEL_ENV", "development");
  vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://test.upstash.io");
  vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "test-only");
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
it("expires presence, batches the roster and separates workspaces", async () => {
  const send = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ result: "OK" }))
    .mockResolvedValueOnce(Response.json({ result: ["1", null] }))
    .mockResolvedValueOnce(Response.json({ result: [null] }));
  vi.stubGlobal("fetch", send);
  expect(await heartbeat("alpha", "alex")).toBe(true);
  expect(await online("alpha", ["alex", "sam"])).toEqual(new Set(["alex"]));
  expect(await online("beta", ["alex"])).toEqual(new Set());
  const [set, read, other] = send.mock.calls.map(([, options]) => JSON.parse(options.body));
  expect(set).toEqual(["SET", read[1], "1", "EX", "70"]);
  expect(read[0]).toBe("MGET");
  expect(read[1]).not.toEqual(other[1]);
  expect(read[1]).not.toContain("alex");
  expect(send.mock.calls[0][1].redirect).toBe("error");
});
it("falls back on Redis errors, malformed replies and missing credentials", async () => {
  const send = vi
    .fn()
    .mockRejectedValueOnce(Error("timeout"))
    .mockResolvedValueOnce(Response.json({ result: [] }))
    .mockResolvedValueOnce(new Response(null, { status: 429 }));
  vi.stubGlobal("fetch", send);
  expect(await heartbeat("a", "b")).toBe(false);
  expect(await online("a", ["b"])).toBeNull();
  expect(await online("a", ["b"])).toBeNull();
  vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
  expect(await heartbeat("a", "b")).toBe(false);
  expect(send).toHaveBeenCalledTimes(3);
});
it("never calls Upstash from isolated tests, previews or untrusted origins", () => {
  vi.stubEnv("STRATA_TEST_ISOLATED", "1");
  expect(redisConfigured()).toBe(false);
  vi.stubEnv("STRATA_TEST_ISOLATED", "0");
  vi.stubEnv("VERCEL_ENV", "preview");
  expect(redisConfigured()).toBe(false);
  vi.stubEnv("VERCEL_ENV", "development");
  vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://test.upstash.io.example.org");
  expect(redisConfigured()).toBe(false);
});
