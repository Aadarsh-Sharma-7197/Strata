// @vitest-environment node
import { it, expect } from "vitest";
import { jwtVerify } from "jose";
import { subscribeToken, channelScope } from "../../apps/web/src/lib/realtime";
it("issues short-lived identified subscribe-only tokens scoped to one workspace", async () => {
  const secret = "isolated-only-test-key-1234567890123456789";
  const token = await subscribeToken("key:" + secret, "alex", "studio");
  const { payload } = await jwtVerify(token, new TextEncoder().encode(secret), {
    algorithms: ["HS256"],
  });
  expect(payload["x-ably-clientId"]).toEqual("alex");
  expect(JSON.parse(String(payload["x-ably-capability"]))).toEqual({
    "team:studio": ["subscribe"],
  });
  expect(payload.exp! - payload.iat!).toBe(600);
});

it("rotates the push scope on removal but not roster ordering", () => {
  const a = { id: "a" },
    b = { id: "b" };
  expect(channelScope("one", [a, b])).toEqual(channelScope("one", [b, a]));
  expect(channelScope("one", [a])).not.toEqual(channelScope("one", [a, b]));
  expect(channelScope("one", [a])).not.toEqual(channelScope("two", [a]));
});
