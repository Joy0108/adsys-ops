import "server-only";
import { cache } from "react";
import { and, desc, eq, gt, ilike } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { departments, inventoryAlerts, inventoryItems, stockMovements, users } from "@/lib/db/schema";
import { expiryTier } from "@/lib/utils";
import { csvDate, csvNum, rowGetter } from "@/lib/csv";
import { writeAudit } from "./audit";
import { notifyReorder } from "./notifications";

export const listInventory = cache(_listInventory);

async function _listInventory(filters?: { category?: string; departmentId?: string; q?: string; lowOnly?: boolean }) {
  const db = await getDb();
  const where = [];
  if (filters?.category) where.push(eq(inventoryItems.category, filters.category));
  if (filters?.departmentId) where.push(eq(inventoryItems.departmentId, filters.departmentId));
  if (filters?.q) where.push(ilike(inventoryItems.name, `%${filters.q}%`));
  const rows = await db
    .select({
      id: inventoryItems.id, sku: inventoryItems.sku, name: inventoryItems.name,
      category: inventoryItems.category, departmentId: inventoryItems.departmentId,
      departmentName: departments.name, location: inventoryItems.location, unit: inventoryItems.unit,
      packSize: inventoryItems.packSize, baseStock: inventoryItems.baseStock, onHand: inventoryItems.onHand,
      reorderLevel: inventoryItems.reorderLevel, expiryDate: inventoryItems.expiryDate, createdAt: inventoryItems.createdAt,
    })
    .from(inventoryItems)
    .leftJoin(departments, eq(inventoryItems.departmentId, departments.id))
    .where(where.length ? and(...where) : undefined)
    .orderBy(inventoryItems.category, inventoryItems.name);

  const decorated = rows.map((r) => ({
    ...r,
    expiry: expiryTier(r.expiryDate as any),
    isLow: r.reorderLevel != null && r.onHand <= r.reorderLevel,
  }));
  return filters?.lowOnly ? decorated.filter((d) => d.isLow) : decorated;
}

export async function listCategories(): Promise<string[]> {
  const db = await getDb();
  const rows = await db.select({ c: inventoryItems.category }).from(inventoryItems);
  return Array.from(new Set(rows.map((r) => r.c).filter(Boolean))) as string[];
}

/** Lightweight options for order line-item pickers. */
export async function listInventoryOptions() {
  const db = await getDb();
  return db
    .select({ id: inventoryItems.id, name: inventoryItems.name, sku: inventoryItems.sku, unit: inventoryItems.unit, location: inventoryItems.location, onHand: inventoryItems.onHand })
    .from(inventoryItems)
    .orderBy(inventoryItems.name);
}

async function _listAlerts(openOnly = true) {
  const db = await getDb();
  return db
    .select({
      id: inventoryAlerts.id, type: inventoryAlerts.type, severity: inventoryAlerts.severity,
      daysToStockout: inventoryAlerts.daysToStockout, message: inventoryAlerts.message,
      status: inventoryAlerts.status, createdAt: inventoryAlerts.createdAt,
      itemName: inventoryItems.name, itemId: inventoryItems.id, location: inventoryItems.location,
    })
    .from(inventoryAlerts)
    .leftJoin(inventoryItems, eq(inventoryAlerts.inventoryItemId, inventoryItems.id))
    .where(openOnly ? eq(inventoryAlerts.status, "open") : undefined)
    .orderBy(desc(inventoryAlerts.createdAt));
}
// Deduped per request: Inventory page + inventoryStats() both call listAlerts(true).
export const listAlerts = cache(_listAlerts);

export type Withdrawal = {
  id: string;
  movedAt: string | null;
  createdAt: Date;
  qtyTaken: number;
  remaining: number | null;
  notes: string | null;
  itemId: string | null;
  itemName: string | null;
  sku: string | null;
  unit: string | null;
  category: string | null;
  departmentId: string | null;
  departmentName: string | null;
  takenById: string | null;
  takenByName: string | null;
};

/**
 * The stock-withdrawal log: who took what, how much, when, and from which
 * department. ONE indexed join query (stock_movements → item → department →
 * user), newest first. qty_taken > 0 = stock leaving (a withdrawal); receipts
 * from deliveries are stored negative and excluded. Filtering happens client-side
 * on this single fetch, so adding it costs no extra round-trip and latency stays flat.
 */
async function _listWithdrawals(limit = 1000): Promise<Withdrawal[]> {
  const db = await getDb();
  const rows = await db
    .select({
      id: stockMovements.id,
      movedAt: stockMovements.movedAt,
      createdAt: stockMovements.createdAt,
      qtyTaken: stockMovements.qtyTaken,
      remaining: stockMovements.remaining,
      notes: stockMovements.notes,
      itemId: inventoryItems.id,
      itemName: inventoryItems.name,
      sku: inventoryItems.sku,
      unit: inventoryItems.unit,
      category: inventoryItems.category,
      departmentId: inventoryItems.departmentId,
      departmentName: departments.name,
      takenById: stockMovements.takenById,
      takenByName: users.name,
    })
    .from(stockMovements)
    .leftJoin(inventoryItems, eq(stockMovements.inventoryItemId, inventoryItems.id))
    .leftJoin(departments, eq(inventoryItems.departmentId, departments.id))
    .leftJoin(users, eq(stockMovements.takenById, users.id))
    .where(gt(stockMovements.qtyTaken, 0))
    .orderBy(desc(stockMovements.movedAt), desc(stockMovements.createdAt))
    .limit(limit);
  return rows as Withdrawal[];
}
export const listWithdrawals = cache(_listWithdrawals);

export type CreateInventoryInput = {
  name: string;
  sku?: string | null;
  category?: string | null;
  departmentId?: string | null;
  location?: string | null;
  unit?: string | null;
  packSize?: string | null;
  onHand?: number;
  reorderLevel?: number | null;
  expiryDate?: string | null;
};

export async function createInventoryItem(input: CreateInventoryInput, actorId?: string | null) {
  const db = await getDb();
  const [row] = await db
    .insert(inventoryItems)
    .values({
      name: input.name, sku: input.sku ?? undefined, category: input.category ?? undefined,
      departmentId: input.departmentId ?? undefined,
      location: input.location ?? undefined, unit: input.unit ?? undefined, packSize: input.packSize ?? undefined,
      onHand: input.onHand ?? 0, baseStock: input.onHand ?? 0,
      reorderLevel: input.reorderLevel ?? undefined, expiryDate: input.expiryDate ?? undefined,
    })
    .returning();
  await writeAudit({ actorId, action: "create", entityType: "inventory_item", entityId: row.id, after: row });
  return row;
}

export async function updateInventoryItem(id: string, patch: Partial<CreateInventoryInput>, actorId?: string | null) {
  const db = await getDb();
  const [before] = await db.select().from(inventoryItems).where(eq(inventoryItems.id, id));
  const [row] = await db
    .update(inventoryItems)
    .set({
      ...(patch.name !== undefined ? { name: patch.name } : {}),
      ...(patch.sku !== undefined ? { sku: patch.sku ?? null } : {}),
      ...(patch.category !== undefined ? { category: patch.category ?? null } : {}),
      ...(patch.departmentId !== undefined ? { departmentId: patch.departmentId ?? null } : {}),
      ...(patch.location !== undefined ? { location: patch.location ?? null } : {}),
      ...(patch.unit !== undefined ? { unit: patch.unit ?? null } : {}),
      ...(patch.packSize !== undefined ? { packSize: patch.packSize ?? null } : {}),
      ...(patch.onHand !== undefined ? { onHand: patch.onHand } : {}),
      ...(patch.reorderLevel !== undefined ? { reorderLevel: patch.reorderLevel ?? null } : {}),
      ...(patch.expiryDate !== undefined ? { expiryDate: patch.expiryDate ?? null } : {}),
    })
    .where(eq(inventoryItems.id, id))
    .returning();
  await writeAudit({ actorId, action: "update", entityType: "inventory_item", entityId: id, before, after: row });
  return row;
}

/** Add stock (e.g. an order was delivered). Records a movement with negative qtyTaken. */
export async function receiveStock(itemId: string, qty: number, note: string, actorId?: string | null) {
  const db = await getDb();
  const [item] = await db.select().from(inventoryItems).where(eq(inventoryItems.id, itemId));
  if (!item) return;
  const remaining = item.onHand + qty;
  await db.update(inventoryItems).set({ onHand: remaining }).where(eq(inventoryItems.id, itemId));
  await db.insert(stockMovements).values({
    inventoryItemId: itemId, movedAt: new Date().toISOString().slice(0, 10),
    qtyTaken: -qty, remaining, notes: note, source: "manual",
  });
  // a receipt may clear an open low-stock alert
  if (item.reorderLevel != null && remaining > item.reorderLevel) {
    await db.update(inventoryAlerts).set({ status: "resolved" })
      .where(and(eq(inventoryAlerts.inventoryItemId, itemId), eq(inventoryAlerts.status, "open")));
  }
  await writeAudit({ actorId, action: "receive", entityType: "inventory_item", entityId: itemId, before: { onHand: item.onHand }, after: { onHand: remaining } });
}

/** Reverse a previous receipt (e.g. an order moved out of "delivered"). */
export async function reverseStock(itemId: string, qty: number, note: string, actorId?: string | null) {
  const db = await getDb();
  const [item] = await db.select().from(inventoryItems).where(eq(inventoryItems.id, itemId));
  if (!item) return;
  const remaining = Math.max(0, item.onHand - qty);
  await db.update(inventoryItems).set({ onHand: remaining }).where(eq(inventoryItems.id, itemId));
  await db.insert(stockMovements).values({
    inventoryItemId: itemId, movedAt: new Date().toISOString().slice(0, 10),
    qtyTaken: qty, remaining, notes: note, source: "manual",
  });
  await writeAudit({ actorId, action: "reverse", entityType: "inventory_item", entityId: itemId, before: { onHand: item.onHand }, after: { onHand: remaining } });
}

export async function logWithdrawal(
  input: { inventoryItemId: string; qtyTaken: number; notes?: string | null; takenById?: string | null; reorderFlag?: boolean; source?: string },
  actorId?: string | null,
) {
  const db = await getDb();
  const [item] = await db.select().from(inventoryItems).where(eq(inventoryItems.id, input.inventoryItemId));
  if (!item) throw new Error("Inventory item not found");
  const remaining = Math.max(0, item.onHand - input.qtyTaken);

  const [movement] = await db.insert(stockMovements).values({
    inventoryItemId: input.inventoryItemId, movedAt: new Date().toISOString().slice(0, 10),
    qtyTaken: input.qtyTaken, remaining, takenById: input.takenById ?? undefined,
    reorderFlag: input.reorderFlag ?? false, notes: input.notes ?? undefined,
    source: (input.source as any) ?? "manual",
  }).returning();

  await db.update(inventoryItems).set({ onHand: remaining }).where(eq(inventoryItems.id, input.inventoryItemId));

  if (item.reorderLevel != null && remaining <= item.reorderLevel) {
    const existing = await db.select().from(inventoryAlerts)
      .where(and(eq(inventoryAlerts.inventoryItemId, item.id), eq(inventoryAlerts.status, "open")));
    if (existing.length === 0) {
      await db.insert(inventoryAlerts).values({
        inventoryItemId: item.id, type: remaining <= 0 ? "low_stock" : "stockout_risk",
        severity: remaining <= 0 ? "high" : "medium",
        message: `${item.name}: ${remaining} left (reorder at ${item.reorderLevel}).`,
      });
    }
    // email the recipients when an item reaches its reorder point (deduped)
    await notifyReorder({ id: item.id, name: item.name, onHand: remaining, reorderLevel: item.reorderLevel });
  }
  await writeAudit({ actorId, action: "withdraw", entityType: "inventory_item", entityId: item.id, before: { onHand: item.onHand }, after: { onHand: remaining } });
  return { movement, remaining };
}

export async function resolveAlert(id: string, actorId?: string | null) {
  const db = await getDb();
  await db.update(inventoryAlerts).set({ status: "resolved" }).where(eq(inventoryAlerts.id, id));
  await writeAudit({ actorId, action: "resolve", entityType: "inventory_alert", entityId: id });
}

export const INVENTORY_IMPORT_HEADERS = [
  "Name", "SKU", "Category", "Department", "Location", "Unit", "Pack size", "On hand", "Reorder level", "Expiry date",
];

/** Bulk-import inventory items from parsed CSV rows. Department matched by name. */
export async function importInventory(rows: Record<string, string>[], actorId?: string | null) {
  const db = await getDb();
  const depts = await db.select({ id: departments.id, name: departments.name }).from(departments);
  const deptByName = new Map(depts.map((d) => [d.name.toLowerCase(), d.id]));
  let created = 0, skipped = 0;
  const errors: string[] = [];
  for (let i = 0; i < rows.length; i++) {
    const g = rowGetter(rows[i]);
    const name = g("name", "item", "item name", "product");
    if (!name) { skipped++; continue; }
    try {
      await createInventoryItem({
        name,
        sku: g("sku") || null,
        category: g("category") || null,
        departmentId: deptByName.get(g("department").toLowerCase()) ?? null,
        location: g("location", "rack") || null,
        unit: g("unit") || null,
        packSize: g("pack size", "packsize") || null,
        onHand: csvNum(g("on hand", "onhand", "quantity", "stock", "qty")) ?? 0,
        reorderLevel: csvNum(g("reorder level", "reorder", "reorderlevel")),
        expiryDate: csvDate(g("expiry date", "expiry", "expires")),
      }, actorId);
      created++;
    } catch (e) {
      errors.push(`Row ${i + 2}: ${(e as Error).message}`);
    }
  }
  return { created, skipped, errors: errors.slice(0, 25) };
}

export async function inventoryStats() {
  const items = await listInventory();
  const totalItems = items.length;
  const low = items.filter((i) => i.isLow).length;
  const expiringSoon = items.filter((i) => i.expiry === "red" || i.expiry === "amber").length;
  const critical = items.filter((i) => i.expiry === "red").length;
  const alerts = await listAlerts(true);

  const byCategory = new Map<string, number>();
  for (const i of items) {
    const k = i.category ?? "Other";
    byCategory.set(k, (byCategory.get(k) ?? 0) + 1);
  }
  return {
    totalItems, low, expiringSoon, critical, openAlerts: alerts.length,
    byCategory: Array.from(byCategory.entries()).map(([name, value]) => ({ name, value })),
  };
}
