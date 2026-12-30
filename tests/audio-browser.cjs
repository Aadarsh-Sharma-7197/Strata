const ts = require("typescript"),
  { chromium } = require("@playwright/test"),
  fs = require("fs"),
  assert = require("assert/strict");
(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const page = await browser.newPage();
    const code = ts.transpile(fs.readFileSync("apps/web/src/lib/audio-chunks.ts", "utf8"), {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    });
    await page.addScriptTag({ content: "window.exports={};" + code });
    const result = await page.evaluate(async () => {
      const { wave, clips } = window.exports;
      const file = new File([wave(new Float32Array(16000 * 200))], "synthetic.wav", {
        type: "audio/wav",
      });
      const parts = await clips(file);
      const context = new OfflineAudioContext(1, 1, 16000);
      return Promise.all(
        parts.map(async (p) => [
          (await context.decodeAudioData(await p.arrayBuffer())).duration,
          p.size <= 3145728,
        ]),
      );
    });
    assert.deepEqual(result, [
      [90, true],
      [90, true],
      [20, true],
    ]);
    console.log("PASS synthetic Chrome audio", result);
  } finally {
    await browser.close();
  }
})();
