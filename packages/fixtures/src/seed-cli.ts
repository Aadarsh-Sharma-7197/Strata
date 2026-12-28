import { buildSeedDataset } from "./index";

const dataset = buildSeedDataset(true);
console.log(
  JSON.stringify(
    {
      status: "ok",
      mode: "synthetic_fixture_dry_run",
      objectCounts: dataset.objectCounts,
      workspaces: dataset.workspaces.map((w) => ({ id: w.id, name: w.name })),
      note: "Set MONGODB_URI to seed MongoDB Atlas Free; otherwise local store seeds automatically on startup.",
    },
    null,
    2,
  ),
);
