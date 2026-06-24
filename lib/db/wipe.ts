/**
 * Wipe all transactional + master data so accurate data can be imported fresh.
 * KEEPS:
 *   - departments (org structure)
 *   - the owner/admin user (OWNER_EMAIL) — everyone else is removed; new users
 *     re-appear when they create an account and the admin grants them access.
 *
 * Targets local PGlite or cloud Postgres based on APP_DB_MODE (same as setup/seed).
 * Run: npm run db:wipe
 */
import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });
dotenv.config();
import { sql } from "drizzle-orm";
import * as schema from "./schema";
import { PGLITE_DIR } from "./pglite-dir";

const MODE =
  (process.env.APP_DB_MODE as "local" | "cloud" | undefined) ??
  (process.env.DATABASE_URL ? "cloud" : "local");
const OWNER = (process.env.OWNER_EMAIL ?? "").trim().toLowerCase();

// Every table EXCEPT departments + users. Order is irrelevant — CASCADE clears FKs.
const DATA_TABLES = [
  "audit_log", "notification_log", "notification_recipients",
  "reimbursements", "reimbursement_providers", "grants",
  "item_departments", "expenses", "cash_entries", "attachments",
  "inventory_alerts", "stock_movements", "inventory_items",
  "order_payments", "order_items", "purchase_orders", "purchase_requests",
  "items_master", "vendors", "work_item_assignees", "work_items",
];

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function wipe(db: any) {
  console.log(`Truncating ${DATA_TABLES.length} data tables (departments + users kept)…`);
  await db.execute(
    sql.raw(
      `TRUNCATE TABLE ${DATA_TABLES.map((t) => `"${t}"`).join(", ")} RESTART IDENTITY CASCADE;`,
    ),
  );
  if (OWNER) {
    await db.execute(sql`DELETE FROM "users" WHERE lower(email) IS DISTINCT FROM ${OWNER};`);
    console.log(`Removed all users except ${OWNER}.`);
  } else {
    console.warn("OWNER_EMAIL not set — users table left untouched.");
  }
}

async function main() {
  if (MODE === "cloud") {
    const url = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
    if (!url) throw new Error("APP_DB_MODE=cloud but DATABASE_URL/DIRECT_URL is missing.");
    const postgres = (await import("postgres")).default;
    const { drizzle } = await import("drizzle-orm/postgres-js");
    const client = postgres(url, { max: 1, prepare: false });
    const db = drizzle(client, { schema });
    console.log("Target: cloud Postgres");
    await wipe(db);
    await client.end();
  } else {
    const { PGlite } = await import("@electric-sql/pglite");
    const { drizzle } = await import("drizzle-orm/pglite");
    const client = new PGlite(PGLITE_DIR);
    const db = drizzle(client, { schema });
    console.log("Target: local PGlite");
    await wipe(db);
    await client.close();
  }
  console.log("✔ Wipe complete — departments + admin kept, everything else cleared.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
