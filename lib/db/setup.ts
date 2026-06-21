/**
 * Creates the database schema by applying ./drizzle migrations.
 * - local (default): embedded PGlite at .pgdata  (no account needed)
 * - cloud: DATABASE_URL (Supabase)  when APP_DB_MODE=cloud
 *
 * Run: npm run setup
 */
import "dotenv/config";
import * as schema from "./schema";

const MODE =
  (process.env.APP_DB_MODE as "local" | "cloud" | undefined) ??
  (process.env.DATABASE_URL ? "cloud" : "local");

async function main() {
  if (MODE === "cloud") {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("APP_DB_MODE=cloud but DATABASE_URL is missing.");
    const postgres = (await import("postgres")).default;
    const { drizzle } = await import("drizzle-orm/postgres-js");
    const { migrate } = await import("drizzle-orm/postgres-js/migrator");
    const client = postgres(url, { max: 1 });
    const db = drizzle(client, { schema });
    console.log("Applying migrations to cloud Postgres…");
    await migrate(db, { migrationsFolder: "./drizzle" });
    await client.end();
  } else {
    const { PGlite } = await import("@electric-sql/pglite");
    const { drizzle } = await import("drizzle-orm/pglite");
    const { migrate } = await import("drizzle-orm/pglite/migrator");
    const dir = process.env.PGLITE_DIR ?? `${process.cwd()}/.pgdata`;
    const client = new PGlite(dir);
    const db = drizzle(client, { schema });
    console.log(`Applying migrations to local PGlite at ${dir}…`);
    await migrate(db, { migrationsFolder: "./drizzle" });
    await client.close();
  }
  console.log("✔ Database schema ready.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
