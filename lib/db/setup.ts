/**
 * Creates the database schema by applying ./drizzle migrations.
 * - local (default): embedded PGlite at .pgdata  (no account needed)
 * - cloud: DATABASE_URL (Supabase)  when APP_DB_MODE=cloud
 *
 * Run: npm run setup
 */
import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });
dotenv.config();
import * as schema from "./schema";
import { PGLITE_DIR } from "./pglite-dir";

const MODE =
  (process.env.APP_DB_MODE as "local" | "cloud" | undefined) ??
  (process.env.DATABASE_URL ? "cloud" : "local");

async function main() {
  if (MODE === "cloud") {
    // migrations prefer the direct/session-pooler URL (DIRECT_URL); fall back to DATABASE_URL
    const url = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
    if (!url) throw new Error("APP_DB_MODE=cloud but DATABASE_URL/DIRECT_URL is missing.");
    const postgres = (await import("postgres")).default;
    const { drizzle } = await import("drizzle-orm/postgres-js");
    const { migrate } = await import("drizzle-orm/postgres-js/migrator");
    const client = postgres(url, { max: 1, prepare: false });
    const db = drizzle(client, { schema });
    console.log("Applying migrations to cloud Postgres…");
    await migrate(db, { migrationsFolder: "./drizzle" });
    await client.end();
  } else {
    const { PGlite } = await import("@electric-sql/pglite");
    const { drizzle } = await import("drizzle-orm/pglite");
    const { migrate } = await import("drizzle-orm/pglite/migrator");
    const client = new PGlite(PGLITE_DIR);
    const db = drizzle(client, { schema });
    console.log(`Applying migrations to local PGlite at ${PGLITE_DIR}…`);
    await migrate(db, { migrationsFolder: "./drizzle" });
    await client.close();
  }
  console.log("✔ Database schema ready.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
