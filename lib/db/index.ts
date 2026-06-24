import "server-only";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { drizzle as drizzlePg } from "drizzle-orm/postgres-js";
import * as schema from "./schema";
import { PGLITE_DIR } from "./pglite-dir";

// ----------------------------------------------------------------------------
// Dual driver: local dev uses embedded PGlite (no account/Docker needed),
// production uses a Supabase/Postgres connection string. Same Drizzle schema.
//
// CRITICAL: PGlite's on-disk database must be opened by exactly ONE client per
// process — concurrent opens of the same data dir corrupt it ("unreachable").
// Next.js evaluates this module in several module graphs (RSC, route handlers,
// server actions), so the singleton lives on `globalThis` (shared per process),
// stored as a PROMISE so all callers await the same in-flight creation.
// ----------------------------------------------------------------------------

export const DB_MODE =
  (process.env.APP_DB_MODE as "local" | "cloud" | undefined) ??
  (process.env.DATABASE_URL ? "cloud" : "local");

export { PGLITE_DIR };

type DrizzleDb =
  | ReturnType<typeof drizzlePglite<typeof schema>>
  | ReturnType<typeof drizzlePg<typeof schema>>;

declare global {
  // eslint-disable-next-line no-var
  var __adsysDbPromise: Promise<DrizzleDb> | undefined;
}

async function createDb(): Promise<DrizzleDb> {
  if (DB_MODE === "cloud") {
    const url = process.env.DATABASE_URL;
    if (!url) {
      throw new Error(
        "APP_DB_MODE=cloud but DATABASE_URL is not set. Add your Supabase connection string to .env.local",
      );
    }
    const postgres = (await import("postgres")).default;
    // prepare:false for the pgbouncer transaction pooler; a slightly larger pool
    // + timeouts keep concurrent page renders from queueing on a remote DB.
    const client = postgres(url, {
      prepare: false,
      max: 10,
      idle_timeout: 20,
      connect_timeout: 15,
    });
    return drizzlePg(client, { schema });
  }

  const { PGlite } = await import("@electric-sql/pglite");
  const client = new PGlite(PGLITE_DIR);
  await client.waitReady;
  return drizzlePglite(client, { schema });
}

/** The single shared DB handle for this process. Always await it. */
export function getDb(): Promise<DrizzleDb> {
  if (!globalThis.__adsysDbPromise) {
    globalThis.__adsysDbPromise = createDb();
  }
  return globalThis.__adsysDbPromise;
}

export { schema };
