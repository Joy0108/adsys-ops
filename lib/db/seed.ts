/**
 * Seeds the database from lib/db/seed-data.json (real, gitignored) if present,
 * otherwise lib/db/seed-data.sample.json (synthetic). Idempotent: clears then inserts.
 *
 * Run: npm run db:seed   (run `npm run setup` first to create the schema)
 */
import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });
dotenv.config();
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
    const url = process.env.DIRECT_URL ?? process.env.DATABASE_URL!;
    const client = postgres(url, { max: 1, prepare: false });
    return { db: drizzle(client, { schema }), close: () => client.end() };
  }
  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const { PGLITE_DIR } = await import("./pglite-dir");
  const client = new PGlite(PGLITE_DIR);
  return { db: drizzle(client, { schema }), close: () => client.close() };
}

const N = (v: any) => (v == null ? null : String(v));

function daysUntil(iso: string | null): number | null {
  if (!iso) return null;
  return Math.round((new Date(iso).getTime() - Date.now()) / 86_400_000);
}

async function main() {
  const realPath = join(process.cwd(), "lib/db/seed-data.json");
  const samplePath = join(process.cwd(), "lib/db/seed-data.sample.json");
  const dataPath = existsSync(realPath) ? realPath : samplePath;
  console.log(`Using seed source: ${dataPath.endsWith("sample.json") ? "sample (synthetic)" : "real"}`);
  const data = JSON.parse(readFileSync(dataPath, "utf-8")) as Seed;

  const { db, close } = await connect();
  console.log(`Seeding (${MODE})…`);

  for (const t of [
    "audit_log", "notification_log", "notification_recipients", "reimbursements",
    "reimbursement_providers", "grants", "item_departments", "expenses", "attachments", "cash_entries",
    "inventory_alerts", "stock_movements",
    "order_payments", "order_items", "purchase_orders", "purchase_requests",
    "work_item_assignees", "work_items", "inventory_items",
    "items_master", "vendors", "users", "departments",
  ]) {
    await db.execute(sql.raw(`DELETE FROM ${t};`));
  }

  // departments
  const deptRows = await db.insert(schema.departments)
    .values(data.departments.map((d) => ({ name: d.name, color: d.color })))
    .returning();
  const deptId = new Map(deptRows.map((d) => [d.name, d.id]));

  // users
  const userRows = await db.insert(schema.users)
    .values(data.users.map((u) => ({
      name: u.name, email: u.email ?? undefined, role: u.role as any,
      departmentId: u.dept ? deptId.get(u.dept) : undefined,
      canApprove: u.role === "admin" || u.role === "manager",
    })))
    .returning();
  const userByName = new Map(userRows.map((u) => [u.name, u.id]));
  const keyToName = new Map(data.users.map((u) => [u.key, u.name]));
  const userKey = (k: string | null) => (k ? userByName.get(keyToName.get(k) ?? "") : undefined);

  // vendors
  const vendorRows = await db.insert(schema.vendors)
    .values(data.vendors.map((v) => ({
      name: v.name, contactPerson: v.contactPerson ?? undefined, phone: v.phone ?? undefined,
      email: v.email ?? undefined, city: v.city ?? undefined,
      defaultPaymentTerms: v.defaultPaymentTerms ?? undefined,
      leadTimeDays: v.leadTimeDays ?? undefined, notes: v.notes ?? undefined,
    })))
    .returning();
  const vendorId = new Map(vendorRows.map((v) => [v.name.toLowerCase(), v.id]));

  // items master
  await db.insert(schema.itemsMaster).values(
    data.itemsMaster.map((it) => ({
      sku: it.sku ?? undefined, name: it.name, category: it.category ?? undefined,
      unit: it.unit ?? undefined, stdPrice: N(it.stdPrice) ?? undefined,
      preferredVendorId: it.preferredVendor ? vendorId.get(String(it.preferredVendor).toLowerCase()) : undefined,
      specs: it.specs ?? undefined,
    })),
  );

  // map an inventory category to a department (best-effort)
  const deptForCategory = (cat?: string | null): string | undefined => {
    const c = (cat ?? "").toLowerCase();
    if (c.includes("test kit") && deptId.get("JCDC Prep")) return deptId.get("JCDC Prep");
    if (deptId.get("Lab")) return deptId.get("Lab");
    return deptRows[0]?.id;
  };

  // inventory items (before orders, so order lines can link)
  const invRows = await db.insert(schema.inventoryItems)
    .values(data.inventoryItems.map((i) => ({
      sku: i.sku ?? undefined, name: i.name, category: i.category ?? undefined,
      departmentId: deptForCategory(i.category),
      location: i.location ?? undefined, unit: i.unit ?? undefined, packSize: i.packSize ?? undefined,
      baseStock: i.baseStock ?? 0, onHand: i.onHand ?? 0,
      reorderLevel: i.reorderLevel ?? undefined, expiryDate: i.expiryDate ?? undefined,
    })))
    .returning();
  const invByName = new Map(invRows.map((i) => [i.name.toLowerCase(), i.id]));
  const invDeptByName = new Map(invRows.map((i) => [i.name.toLowerCase(), i.departmentId]));

  // work items + assignees
  const wiRows = await db.insert(schema.workItems)
    .values(data.workItems.map((w) => ({
      type: "task" as const, title: w.title, ownerText: w.ownerText ?? undefined,
      ownerId: userKey(w.ownerKey), departmentId: deptId.get(w.department),
      priority: w.priority, status: w.status, dueDate: w.dueDate ?? undefined,
      notes: w.notes ?? undefined, source: "import" as const,
    })))
    .returning();
  const assignees = wiRows
    .map((row, idx) => ({ row, key: data.workItems[idx].ownerKey as string | null }))
    .filter((x) => userKey(x.key))
    .map((x) => ({ workItemId: x.row.id, userId: userKey(x.key)! }));
  if (assignees.length) await db.insert(schema.workItemAssignees).values(assignees);

  // purchase requests (+ department tag)
  const prRows = await db.insert(schema.purchaseRequests).values(
    data.purchaseRequests.map((p) => ({
      itemText: p.itemText, qty: p.qty ?? undefined, unit: p.unit ?? undefined,
      purpose: p.purpose ?? undefined, departmentId: p.department ? deptId.get(p.department) : undefined,
      requestedById: userKey(p.requestedByKey), urgency: p.urgency, status: p.status, source: "manual" as const,
    })),
  ).returning();
  const prDeptTags = prRows
    .map((r) => ({ entityType: "purchase_request" as const, entityId: r.id, departmentId: r.departmentId }))
    .filter((x) => x.departmentId) as { entityType: string; entityId: string; departmentId: string }[];
  if (prDeptTags.length) await db.insert(schema.itemDepartments).values(prDeptTags);

  // group seeded rows: same PO-ID = ONE order with many line items; blank PO-ID = its own order
  const today = new Date().toISOString().slice(0, 10);
  const groups = new Map<string, any[]>();
  const singles: any[][] = [];
  for (const o of data.purchaseOrders) {
    const pid = String(o.zohoPoId ?? "").trim();
    if (pid) {
      if (!groups.has(pid)) groups.set(pid, []);
      groups.get(pid)!.push(o);
    } else {
      singles.push([o]);
    }
  }
  const orderGroups = [...Array.from(groups.values()), ...singles];

  for (const lines of orderGroups) {
    const head = lines[0];
    const status = (head.status as string) ?? "ordered";
    const headKey = String(head.itemText ?? "").toLowerCase();
    const orderDeptId = invDeptByName.get(headKey) ?? deptForCategory(null);
    const [order] = await db.insert(schema.purchaseOrders).values({
      poId: head.zohoPoId ?? undefined,
      vendorId: head.vendorName ? vendorId.get(String(head.vendorName).toLowerCase()) : undefined,
      departmentId: orderDeptId,
      poDate: head.poDate ?? undefined,
      paymentTerms: head.paymentTerms ?? undefined,
      pocText: head.pocText ?? undefined,
      leadTimeDays: head.leadTimeDays ?? undefined,
      expDelivery: head.expDelivery ?? undefined,
      deliveredOn: head.deliveredOn ?? undefined,
      status: status as any,
      appliedToInventory: status === "delivered",
      // historical seeded orders that are ordered/delivered are already approved
      approvalStatus: status === "draft" ? "pending" : "approved",
      approvedAt: status === "draft" ? undefined : new Date(),
    }).returning();
    if (orderDeptId) {
      await db.insert(schema.itemDepartments).values({ entityType: "order", entityId: order.id, departmentId: orderDeptId });
    }

    let total = 0;
    for (const line of lines) {
      const nameKey = String(line.itemText ?? "").toLowerCase();
      await db.insert(schema.orderItems).values({
        orderId: order.id,
        inventoryItemId: invByName.get(nameKey),
        itemName: line.itemText ?? "Item",
        qty: line.qty ?? 1,
        unit: line.unit ?? undefined,
        unitCost: N(line.unitCost) ?? undefined,
        createdInventory: false,
      });
      total += (line.qty ?? 1) * Number(line.unitCost ?? 0);
    }

    // dated installment payments: delivered → paid in full; ordered → ~half (creates pending)
    if (total > 0) {
      if (status === "delivered") {
        await db.insert(schema.orderPayments).values({
          orderId: order.id, paidOn: head.deliveredOn ?? head.poDate ?? today, amount: String(total.toFixed(2)), note: "Full payment",
        });
      } else if (status === "ordered") {
        await db.insert(schema.orderPayments).values({
          orderId: order.id, paidOn: head.poDate ?? today, amount: String((total / 2).toFixed(2)), note: "Advance",
        });
      }
    }
  }

  // opening funds (so the financial dashboard shows a net balance)
  await db.insert(schema.cashEntries).values({
    entryDate: "2026-01-01", amount: "5000000.00", kind: "funds", note: "Opening balance",
  });

  // a starter notification recipient (change in Settings)
  await db.insert(schema.notificationRecipients).values({
    email: "ops@example.com", label: "Ops inbox", active: true,
  });

  // reimbursement providers + a couple grants
  await db.insert(schema.reimbursementProviders).values([
    { name: "FITT", notes: "Foundation for Innovation and Technology Transfer" },
    { name: "BFI (Pfizer program)", notes: "Biotech reimbursement program" },
  ]);
  await db.insert(schema.grants).values([
    { name: "Seed Grant 2026", provider: "BIRAC", value: "2500000.00", receivedDate: "2026-02-15", reflectInBalance: false, note: "Tracked separately; not yet in balance" },
    { name: "Innovation Grant", provider: "DST", value: "1500000.00", receivedDate: "2026-04-10", reflectInBalance: false },
  ]);

  // a few activity-log entries so the Activity tab isn't empty on first load
  const aAdmin = userRows.find((u) => u.role === "admin")?.id;
  const aMgr = userRows.find((u) => u.role === "manager")?.id;
  const aInv = userRows.find((u) => u.role === "inventory")?.id;
  const aFin = userRows.find((u) => u.role === "finance")?.id;
  await db.insert(schema.auditLog).values([
    { actorId: aMgr ?? aAdmin, action: "create", entityType: "purchase_request", after: { itemText: "Reagent restock" } },
    { actorId: aAdmin, action: "approved", entityType: "purchase_order", after: { poId: "PO-00097" } },
    { actorId: aInv ?? aAdmin, action: "withdraw", entityType: "inventory_item", after: { name: invRows[0]?.name ?? "an item" } },
    { actorId: aFin ?? aAdmin, action: "create", entityType: "order_payment", after: {} },
    { actorId: aAdmin, action: "create", entityType: "vendor", after: { name: vendorRows[0]?.name ?? "a vendor" } },
  ]);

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

  const counts: Record<string, number> = {};
  for (const name of [
    "departments", "users", "work_items", "work_item_assignees", "vendors",
    "items_master", "purchase_orders", "order_items", "order_payments", "purchase_requests",
    "inventory_items", "inventory_alerts", "cash_entries", "item_departments",
    "grants", "reimbursement_providers",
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
