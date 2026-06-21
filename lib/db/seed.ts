/**
 * Seeds the database from lib/db/seed-data.json (extracted from the real
 * Adsys spreadsheets). Idempotent: clears the tables first, then inserts.
 *
 * Run: npm run db:seed   (run `npm run setup` first to create the schema)
 */
import "dotenv/config";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { sql } from "drizzle-orm";
import * as schema from "./schema";

type Seed = {
  departments: { name: string; color: string }[];
  users: { key: string; name: string; email: string | null; role: string; dept: string | null }[];
  workItems: any[];
  vendors: any[];
  itemsMaster: any[];
  purchaseOrders: any[];
  purchaseRequests: any[];
  inventoryItems: any[];
};

const MODE =
  (process.env.APP_DB_MODE as "local" | "cloud" | undefined) ??
  (process.env.DATABASE_URL ? "cloud" : "local");

async function connect() {
  if (MODE === "cloud") {
    const postgres = (await import("postgres")).default;
    const { drizzle } = await import("drizzle-orm/postgres-js");
    const client = postgres(process.env.DATABASE_URL!, { max: 1 });
    return { db: drizzle(client, { schema }), close: () => client.end() };
  }
  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const dir = process.env.PGLITE_DIR ?? `${process.cwd()}/.pgdata`;
  const client = new PGlite(dir);
  return { db: drizzle(client, { schema }), close: () => client.close() };
}

const N = (v: any) => (v == null ? null : String(v)); // numeric -> string for pg

function daysUntil(iso: string | null): number | null {
  if (!iso) return null;
  const d = new Date(iso).getTime();
  return Math.round((d - Date.now()) / 86_400_000);
}

async function main() {
  // Prefer the real (gitignored) data if present; otherwise use the committed
  // synthetic sample so a fresh clone still seeds a working demo.
  const realPath = join(process.cwd(), "lib/db/seed-data.json");
  const samplePath = join(process.cwd(), "lib/db/seed-data.sample.json");
  const dataPath = existsSync(realPath) ? realPath : samplePath;
  console.log(`Using seed source: ${dataPath.endsWith("sample.json") ? "sample (synthetic)" : "real"}`);
  const data = JSON.parse(readFileSync(dataPath, "utf-8")) as Seed;

  const { db, close } = await connect();
  console.log(`Seeding (${MODE})…`);

  // clear (respect FK order)
  for (const t of [
    "audit_log", "ai_events", "inventory_alerts", "stock_movements",
    "daily_updates", "approvals", "purchase_orders", "purchase_requests",
    "inventory_items", "items_master", "vendors", "work_items", "users", "departments",
  ]) {
    await db.execute(sql.raw(`DELETE FROM ${t};`));
  }

  // departments
  const deptRows = await db
    .insert(schema.departments)
    .values(data.departments.map((d) => ({ name: d.name, color: d.color })))
    .returning();
  const deptId = new Map(deptRows.map((d) => [d.name, d.id]));

  // users
  const userRows = await db
    .insert(schema.users)
    .values(
      data.users.map((u) => ({
        name: u.name,
        email: u.email ?? undefined,
        role: u.role as any,
        departmentId: u.dept ? deptId.get(u.dept) : undefined,
      })),
    )
    .returning();
  const userByName = new Map(userRows.map((u) => [u.name, u.id]));
  // map seed "key" -> user id via name
  const keyToName = new Map(data.users.map((u) => [u.key, u.name]));
  const userKey = (k: string | null) =>
    k ? userByName.get(keyToName.get(k) ?? "") : undefined;

  // vendors
  const vendorRows = await db
    .insert(schema.vendors)
    .values(
      data.vendors.map((v) => ({
        name: v.name,
        contactPerson: v.contactPerson ?? undefined,
        phone: v.phone ?? undefined,
        email: v.email ?? undefined,
        city: v.city ?? undefined,
        defaultPaymentTerms: v.defaultPaymentTerms ?? undefined,
        leadTimeDays: v.leadTimeDays ?? undefined,
        notes: v.notes ?? undefined,
      })),
    )
    .returning();
  const vendorId = new Map(vendorRows.map((v) => [v.name.toLowerCase(), v.id]));

  // items master
  const itemRows = await db
    .insert(schema.itemsMaster)
    .values(
      data.itemsMaster.map((it) => ({
        sku: it.sku ?? undefined,
        name: it.name,
        category: it.category ?? undefined,
        unit: it.unit ?? undefined,
        stdPrice: N(it.stdPrice) ?? undefined,
        preferredVendorId: it.preferredVendor
          ? vendorId.get(String(it.preferredVendor).toLowerCase())
          : undefined,
        specs: it.specs ?? undefined,
      })),
    )
    .returning();
  const itemByName = new Map(itemRows.map((i) => [i.name.toLowerCase(), i.id]));

  // work items
  await db.insert(schema.workItems).values(
    data.workItems.map((w) => ({
      type: "task" as const,
      title: w.title,
      ownerText: w.ownerText ?? undefined,
      ownerId: userKey(w.ownerKey),
      departmentId: deptId.get(w.department),
      priority: w.priority,
      status: w.status,
      dueDate: w.dueDate ?? undefined,
      notes: w.notes ?? undefined,
      source: "import" as const,
      createdById: undefined,
    })),
  );

  // purchase requests
  const prRows = await db
    .insert(schema.purchaseRequests)
    .values(
      data.purchaseRequests.map((p) => ({
        itemText: p.itemText,
        itemId: itemByName.get(String(p.itemText).toLowerCase()),
        qty: p.qty ?? undefined,
        unit: p.unit ?? undefined,
        purpose: p.purpose ?? undefined,
        departmentId: p.department ? deptId.get(p.department) : undefined,
        requestedById: userKey(p.requestedByKey),
        urgency: p.urgency,
        status: p.status,
        source: "manual" as const,
      })),
    )
    .returning();

  // purchase orders
  await db.insert(schema.purchaseOrders).values(
    data.purchaseOrders.map((o) => ({
      zohoPoId: o.zohoPoId ?? undefined,
      vendorId: o.vendorName ? vendorId.get(String(o.vendorName).toLowerCase()) : undefined,
      poDate: o.poDate ?? undefined,
      unitCost: N(o.unitCost) ?? undefined,
      totalValue: N(o.totalValue) ?? undefined,
      paymentTerms: o.paymentTerms ?? undefined,
      pocText: o.pocText ?? undefined,
      leadTimeDays: o.leadTimeDays ?? undefined,
      expDelivery: o.expDelivery ?? undefined,
      deliveredOn: o.deliveredOn ?? undefined,
      status: o.status,
    })),
  );

  // inventory items
  const invRows = await db
    .insert(schema.inventoryItems)
    .values(
      data.inventoryItems.map((i) => ({
        sku: i.sku ?? undefined,
        name: i.name,
        category: i.category ?? undefined,
        location: i.location ?? undefined,
        unit: i.unit ?? undefined,
        packSize: i.packSize ?? undefined,
        baseStock: i.baseStock ?? 0,
        onHand: i.onHand ?? 0,
        reorderLevel: i.reorderLevel ?? undefined,
        expiryDate: i.expiryDate ?? undefined,
      })),
    )
    .returning();

  // derive inventory alerts
  const alerts: (typeof schema.inventoryAlerts.$inferInsert)[] = [];
  for (const it of invRows) {
    const d = daysUntil(it.expiryDate as any);
    if (it.onHand <= 0) {
      alerts.push({ inventoryItemId: it.id, type: "low_stock", severity: "high", message: `${it.name} is out of stock (${it.location ?? ""}).` });
    } else if (it.reorderLevel != null && it.onHand <= it.reorderLevel) {
      alerts.push({ inventoryItemId: it.id, type: "stockout_risk", severity: "medium", message: `${it.name}: only ${it.onHand} left — at/below reorder level.` });
    }
    if (d != null && d < 90) {
      alerts.push({ inventoryItemId: it.id, type: "expiry", severity: "high", daysToStockout: d, message: `${it.name} expires in ${d} days.` });
    } else if (d != null && d < 365) {
      alerts.push({ inventoryItemId: it.id, type: "expiry", severity: "medium", daysToStockout: d, message: `${it.name} expires in ${d} days.` });
    }
  }
  if (alerts.length) await db.insert(schema.inventoryAlerts).values(alerts);

  // approvals (pipeline demo + one escalated)
  const now = Date.now();
  const day = 86_400_000;
  await db.insert(schema.approvals).values([
    { entityType: "purchase_request", entityId: prRows[1]?.id, entityLabel: "PR: Coverslips (better vendor)", approverId: userKey("jyotish"), status: "pending", slaDue: new Date(now + 2 * day), source: "manual" },
    { entityType: "purchase_order", entityLabel: "PO-104 (finance approval)", approverId: userKey("jyotish"), status: "escalated", slaDue: new Date(now - 3 * day), source: "slack" },
    { entityType: "purchase_request", entityId: prRows[0]?.id, entityLabel: "PR: 500 CBC cartridges", approverId: userKey("hardik"), status: "pending", slaDue: new Date(now + day), source: "slack" },
  ]);

  // daily updates + ai events (Slack demo)
  await db.insert(schema.dailyUpdates).values([
    { userId: userKey("abhishek"), rawText: "Completed vendor discussion. Inventory stock verified. Coverslips arriving Monday. Blocker: vial colour method not finalised.", summary: "2 done, 1 blocker (vial colour method).", status: "confirmed" },
    { userId: userKey("shubham"), rawText: "Creality SOP done, curing station SOP in progress. Coverslips shipped today.", summary: "1 done, 1 in progress.", status: "confirmed" },
  ]);

  await db.insert(schema.aiEvents).values([
    { channel: "purchase-request-report", rawText: "We need 500 CBC cartridges by next week.", intent: "purchase_request", confidence: 0.91, status: "auto_committed", modelUsed: "rules", summary: "Auto-logged PR: 500 CBC cartridges, urgency High, dept Lab.", draft: { item: "CBC cartridges", qty: 500, urgency: "high" } },
    { channel: "inventory-alerts", rawText: "Current reagent stock will only last 7 days.", intent: "inventory_signal", confidence: 0.84, status: "auto_committed", modelUsed: "rules", summary: "Auto-flagged stock-out risk (~7 days) for reagents.", draft: { daysOfStock: 7 } },
    { channel: "daily-updates", rawText: "Saket testing analysis pending, need camera for demo video.", intent: "daily_update", confidence: 0.58, status: "draft", modelUsed: "rules", summary: "Needs confirm: 2 pending actions detected.", draft: { pending: ["Saket testing analysis", "demo video (camera)"] } },
  ]);

  // counts
  const counts: Record<string, number> = {};
  for (const name of [
    "departments", "users", "work_items", "vendors", "items_master",
    "purchase_orders", "purchase_requests", "inventory_items",
    "inventory_alerts", "approvals", "ai_events", "daily_updates",
  ]) {
    const r: any = await db.execute(sql.raw(`SELECT count(*)::int AS c FROM ${name};`));
    counts[name] = r.rows?.[0]?.c ?? r?.[0]?.c ?? 0;
  }
  console.log("✔ Seed complete:", counts);
  await close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
