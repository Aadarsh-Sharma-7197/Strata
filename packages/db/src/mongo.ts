import { MongoClient, type Db } from "mongodb";

/**
 * Bounded MongoClient pool reused across warm serverless invocations.
 * Never connects at module import time during build.
 */
const globalForMongo = globalThis as unknown as {
  __strataMongoClient?: MongoClient;
  __strataMongoPromise?: Promise<MongoClient>;
  __strataDb?: Db;
};

export function isMongoConfigured(): boolean {
  return Boolean(process.env.MONGODB_URI && process.env.MONGODB_URI.trim().length > 0);
}

export async function getMongoDb(): Promise<Db> {
  const uri = process.env.MONGODB_URI;
  const hosted = !!process.env.VERCEL || process.env.STRATA_ENV_MODE === "private_dev";
  if (
    hosted &&
    (!process.env.MONGODB_DB_NAME ||
      process.env.MONGODB_DB_NAME === "strata_dev" ||
      process.env.STRATA_TEST_ISOLATED)
  )
    throw Error("Hosted database configuration required.");
  const dbName = process.env.MONGODB_DB_NAME || "strata_dev";
  if (!uri) {
    throw new Error("MONGODB_URI is not configured. Using local test store.");
  }

  if (!globalForMongo.__strataMongoPromise) {
    const client = new MongoClient(uri, {
      maxPoolSize: 5, // Free-tier M0 friendly bounded pool
      minPoolSize: 0,
      serverSelectionTimeoutMS: 5000,
    });
    globalForMongo.__strataMongoClient = client;
    globalForMongo.__strataMongoPromise = client.connect().catch((err) => {
      globalForMongo.__strataMongoPromise = undefined;
      throw err;
    });
  }

  const connected = await globalForMongo.__strataMongoPromise;
  // Keep a stable handle so per-Db index initialization and workspace caches
  // survive consecutive requests on the same warm worker.
  if (globalForMongo.__strataDb?.databaseName !== dbName)
    globalForMongo.__strataDb = connected.db(dbName);
  return globalForMongo.__strataDb;
}

/**
 * Versioned MongoDB Atlas compound indexes per 03-engineering.md.
 * Safe additive migration — call explicitly during setup/deploy.
 */
export const ATLAS_INDEX_SPECS = [
  { collection: "memberships", key: { workspaceId: 1, userId: 1 }, unique: true },
  { collection: "project_members", key: { workspaceId: 1, projectId: 1, userId: 1 }, unique: true },
  { collection: "tasks", key: { workspaceId: 1, projectId: 1, taskKey: 1 }, unique: true },
  {
    collection: "dependencies",
    key: { workspaceId: 1, projectId: 1, predecessorId: 1, successorId: 1, type: 1 },
    unique: true,
  },
  {
    collection: "dependencies",
    key: { workspaceId: 1, projectId: 1, successorId: 1 },
    unique: false,
  },
  {
    collection: "messages",
    key: { workspaceId: 1, threadId: 1, authorId: 1, clientMessageId: 1 },
    unique: true,
  },
  { collection: "messages", key: { workspaceId: 1, threadId: 1, cursor: 1 }, unique: false },
  {
    collection: "receipts",
    key: { workspaceId: 1, proposalId: 1, proposalRevision: 1 },
    unique: true,
  },
  { collection: "audit_events", key: { workspaceId: 1, createdAt: -1 }, unique: false },
  { collection: "outbox", key: { status: 1, createdAt: 1 }, unique: false },
  {
    collection: "chunks",
    key: { workspaceId: 1, resourceId: 1, version: 1, chunkIndex: 1 },
    unique: true,
  },
] as const;

export const ATLAS_SEARCH_INDEX_NOTE = {
  maxFreeSearchIndexes: 3,
  allocated: [
    "strata_chunks_text (Atlas Search text index on chunks)",
    "strata_chunks_vector (Atlas Vector Search index on chunks with workspaceId & projectId filter fields)",
    "RESERVED (3rd index reserved for zero-downtime migration)",
  ],
};

export async function ensureAtlasIndexes(db: Db): Promise<number> {
  let created = 0;
  for (const spec of ATLAS_INDEX_SPECS) {
    await db.collection(spec.collection).createIndex(spec.key, { unique: spec.unique });
    created++;
  }
  return created;
}
