// Run after the production build, on an isolated CI worker without cloud credentials.
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { MongoMemoryServer } from "mongodb-memory-server-core";
const db = await MongoMemoryServer.create({ instance: { ip: "127.0.0.1" } });
const env = {
  ...process.env,
  STRATA_TEST_ISOLATED: "1",
  STRATA_ENV_MODE: "local_dev",
  STRATA_ENABLE_DEV_IDENTITIES: "true",
  STRATA_AI_MODE: "fixture",
  NEXT_PUBLIC_APP_URL: "http://127.0.0.1:3000",
  AUTH_SECRET: randomUUID(),
  MONGODB_DB_NAME: "ci",
  MONGODB_URI: db.getUri(),
};
const run = (file, args) =>
  new Promise((ok, fail) => {
    const proc = spawn(process.execPath, [file, ...args], { env, stdio: "inherit" });
    proc.on("error", fail);
    proc.on("exit", (code) => (code === 0 ? ok() : fail(Error("Test process failed: " + code))));
  });
try {
  await run("node_modules/vite-node/vite-node.mjs", ["tests/revision-check.ts"]);
  await run("node_modules/@playwright/test/cli.js", ["test", "--workers=2", "--reporter=list"]);
} finally {
  await db.stop();
}
