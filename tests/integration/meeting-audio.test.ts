import { afterEach, it, expect, vi } from "vitest";
import { audioType, transcribe } from "../../apps/web/src/lib/meeting-audio";
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
it("checks audio headers and accepts only complete structured speaker turns", async () => {
  expect(audioType(Buffer.from("not audio"))).toBeNull();
  expect(audioType(Buffer.from("RIFF....WAVE"))).toBe("audio/wav");
  const bytes = Buffer.from("ID3example");
  expect(audioType(bytes)).toBe("audio/mpeg");
  vi.stubEnv("GEMINI_MODEL", "synthetic");
  const result = (finishReason: string) =>
    Response.json({
      candidates: [
        {
          finishReason,
          content: {
            parts: [
              {
                text: JSON.stringify({
                  turns: [{ speaker: 1, text: "We agreed to launch Friday." }],
                }),
              },
            ],
          },
        },
      ],
    });
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValueOnce(result("STOP")).mockResolvedValueOnce(result("MAX_TOKENS")),
  );
  expect(await transcribe(bytes, "audio/mpeg")).toBe("Speaker 1: We agreed to launch Friday.");
  await expect(transcribe(bytes, "audio/mpeg")).rejects.toThrow("Incomplete");
});
