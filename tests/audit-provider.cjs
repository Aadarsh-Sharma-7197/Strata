// Loaded only in the disposable production-build test server.
const assert = require("node:assert/strict");
assert.equal(process.env.STRATA_TEST_ISOLATED, "1");
assert.match(process.env.MONGODB_DB_NAME, /^httptest_[a-f0-9]{32}$/);
const original = globalThis.fetch;
globalThis.fetch = async function (input, init) {
  const url = new URL(typeof input === "string" ? input : input.url || input.href);
  if (url.hostname !== "generativelanguage.googleapis.com") return original(input, init);
  const body = JSON.parse(init?.body || (await input.text()));
  if (JSON.stringify(body).includes("CobaltSecret")) throw Error("Foreign tenant data in prompt");
  if (url.pathname.endsWith(":embedContent"))
    return Response.json({ embedding: { values: Array(768).fill(0.01) } });
  if (JSON.stringify(body).includes("synthetic-outage")) return new Response(null, { status: 503 });
  let result = { tasks: [{ tempKey: "t1", title: "Test launch" }] };
  const part = body.contents[0].parts[0];
  if (part.inlineData) result = { turns: [{ speaker: 1, text: "I will prepare the release." }] };
  if (part.text?.startsWith('{"question"')) {
    const record = JSON.parse(part.text).records[0];
    result = {
      text: "Recorded",
      citations: [{ id: record.id, quote: record.text.slice(0, 12).trim() }],
    };
  }
  return Response.json({
    candidates: [{ finishReason: "STOP", content: { parts: [{ text: JSON.stringify(result) }] } }],
  });
};
