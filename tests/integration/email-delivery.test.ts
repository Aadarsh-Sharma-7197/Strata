import { renderMail } from "../../apps/web/src/lib/email-template";
import { mailReady, provider } from "../../apps/web/src/lib/delivery";
import { afterEach, expect, it, vi } from "vitest";
import { sendMail, preview } from "../../apps/web/src/lib/delivery";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it("sends the account link through Resend and reports delivery API failures", async () => {
  vi.stubEnv("STRATA_TEST_ISOLATED", "0");
  vi.stubEnv("EMAIL_PROVIDER", "resend");
  vi.stubEnv("STRATA_EMAIL_MODE", "");
  vi.stubEnv("RESEND_API_KEY", "synthetic-only");
  vi.stubEnv("EMAIL_FROM", "test@example.invalid");
  vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://strata.example.invalid");
  const send = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ id: "accepted" }))
    .mockResolvedValueOnce(new Response(null, { status: 429 }))
    .mockRejectedValueOnce(new Error("offline"));
  vi.stubGlobal("fetch", send);
  const attempt = () =>
    sendMail(
      { to: "recipient@example.invalid", path: "/verify-email?token=example", kind: "verify" },
      "test",
    );
  expect(await attempt()).toBe("accepted");
  expect(send.mock.calls[0]![0]).toBe("https://api.resend.com/emails");
  expect(send.mock.calls[0]![1].redirect).toBe("error");
  expect(JSON.parse(send.mock.calls[0]![1].body)).toMatchObject({
    from: "test@example.invalid",
    to: ["recipient@example.invalid"],
    text: expect.stringContaining("https://strata.example.invalid/verify-email?token=example"),
  });
  expect(await attempt()).toBe("temporary");
  expect(await attempt()).toBe("temporary");
});

it("cannot expose account link previews on a hosted or production instance", () => {
  vi.stubEnv("STRATA_EMAIL_MODE", "preview");
  vi.stubEnv("STRATA_ENV_MODE", "local_dev");
  vi.stubEnv("VERCEL", "1");
  expect(preview()).toBe(false);
  vi.stubEnv("VERCEL", "");
  vi.stubEnv("NODE_ENV", "production");
  expect(preview()).toBe(false);
});

it("escapes user content and blocks untrusted links", () => {
  const mail = {
    kind: "weekly" as const,
    to: "team@example.invalid",
    workspace: "<img src=x>",
    details: ["<script>"],
    path: "/app",
  };
  const origin = "https://strata.example.invalid";
  const output = renderMail(mail, origin);
  expect(output.html).toContain("&lt;script&gt;");
  expect(output.html).not.toContain("<img");
  expect(() => renderMail({ ...mail, path: "//other.invalid" }, origin)).toThrow();
});
it("rejects ordinary short passwords and prevents real SMTP in isolated tests", () => {
  vi.stubEnv("EMAIL_PROVIDER", "gmail");
  vi.stubEnv("GMAIL_USER", "sender@example.invalid");
  vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://example.invalid");
  vi.stubEnv("STRATA_TEST_ISOLATED", "0");
  vi.stubEnv("STRATA_EMAIL_MODE", "");
  vi.stubEnv("GMAIL_APP_PASSWORD", "short");
  expect(mailReady()).toBe(false);
  vi.stubEnv("GMAIL_APP_PASSWORD", "abcd efgh ijkl mnop");
  expect(mailReady()).toBe(true);
  vi.stubEnv("STRATA_TEST_ISOLATED", "1");
  vi.stubEnv("STRATA_TEST_SMTP_PORT", "");
  expect(provider()).toBe("disabled");
});
