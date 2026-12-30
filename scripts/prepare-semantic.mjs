// Pinned MIT-licensed Potion base 8M from MinishLab. No workspace inputs.
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
const dest = fileURLToPath(new URL("../apps/web/.semantic/", import.meta.url));
const revision = "bf8b056651a2c21b8d2565580b8569da283cab23";
const cache = fileURLToPath(
  new URL(
    "../test-results/hf/hub/models--minishlab--potion-base-8M/snapshots/" + revision + "/",
    import.meta.url,
  ),
);
await mkdir(dest, { recursive: true });
for (const [file, sha] of Object.entries({
  "tokenizer.json": "e67e803f624fb4d67dea1c730d06e1067e1b14d830e2c2202569e3ef0f70bb50",
  "model.safetensors": "f65d0f325faadc1e121c319e2faa41170d3fa07d8c89abd48ca5358d9a223de2",
  "README.md": "de8ec91bf63c5f4c0e20751c227b2d049953e1cab5f8d5d44211c59a44795bdd",
})) {
  const matches = (b) => b && createHash("sha256").update(b).digest("hex") === sha;
  const target = path.join(dest, file);
  if (matches(await readFile(target).catch(() => null))) continue;
  let bytes = await readFile(path.join(cache, file)).catch(() => null);
  if (!matches(bytes)) {
    const res = await fetch(
      "https://huggingface.co/minishlab/potion-base-8M/resolve/" + revision + "/" + file,
      { signal: AbortSignal.timeout(90000) },
    );
    if (!res.ok) throw Error("Model download failed: " + res.status);
    bytes = Buffer.from(await res.arrayBuffer());
  }
  if (!matches(bytes)) throw Error("Unexpected model file: " + file);
  await writeFile(target, bytes);
}
console.log("Verified Potion 8M model and tokenizer");
