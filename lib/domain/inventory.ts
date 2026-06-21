import "server-only";
import { and, desc, eq, ilike } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { inventoryAlerts, inventoryItems, stockMovements, users } from "@/lib/db/schema";
import { expiryTier } from "@/lib/utils";
import { writeAudit } from "./audit";

export async function listInventory(filters?: { category?: string; q?: string; lowOnly?: boolean }) {
  const db = await getDb();
  const where = [];
  if (filters?.category) where.push(eq(inventoryItems.category, filters.category));
  if (filters?.q) where.push(ilike(inventoryItems.name, `%${filters.q}%`));
  const rows = await db
    .select()
    .from(inventoryItems)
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

export async function listAlerts(openOnly = true) {
  const db = await getDb();
  const rows = await db
    .select({
      id: inventoryAlerts.id,
      type: inventoryAlerts.type,
      severity: inventoryAlerts.severity,
      daysToStockout: inventoryAlerts.daysToStockout,
      message: inventoryAlerts.message,
      status: inventoryAlerts.status,
      createdAt: inventoryAlerts.createdAt,
      itemName: inventoryItems.name,
      itemId: inventoryItems.id,
      location: inventoryItems.location,
    })
    .from(inventoryAlerts)
    .leftJoin(inventoryItems, eq(inventoryAlerts.inventoryItemId, inventoryItems.id))
    .where(openOnly ? eq(inventoryAlerts.status, "open") : undefined)
    .orderBy(desc(inventoryAlerts.createdAt));
  return rows;
}

/** Log a withdrawal: decrement on-hand, record movement, refresh low-stock alert. */
export async function logWithdrawal(
  input: { inventoryItemId: string; qtyTaken: number; notes?: string | null; takenById?: string | null; reorderFlag?: boolean; source?: string },
  actorId?: string | null,
) {
  const db = await getDb();
  const [item] = await db.select().from(inventoryItems).where(eq(inventoryItems.id, input.inventoryItemId));
  if (!item) throw new Error("Inventory item not found");
  const remaining = Math.max(0, item.onHand - input.qtyTaken);

  const [movement] = await db
    .insert(stockMovements)
    .values({
      inventoryItemId: input.inventoryItemId,
      movedAt: new Date().toISOString().slice(0, 10),
      qtyTaken: input.qtyTaken,
      remaining,
      takenById: input.takenById ?? undefined,
      reorderFlag: input.reorderFlag ?? false,
      notes: input.notes ?? undefined,
      source: (input.source as any) ?? "manual",
    })
    .returning();

  await db.update(inventoryItems).set({ onHand: remaining }).where(eq(inventoryItems.id, input.inventoryItemId));

  // refresh alert
  if (item.reorderLevel != null && remaining <= item.reorderLevel) {
    const existing = await db
      .select()
      .from(inventoryAlerts)
      .where(and(eq(inventoryAlerts.inventoryItemId, item.id), eq(inventoryAlerts.status, "open")));
    if (existing.length === 0) {
      await db.insert(inventoryAlerts).values({
        inventoryItemId: item.id,
        type: remaining <= 0 ? "low_stock" : "stockout_risk",
        severity: remaining <= 0 ? "high" : "medium",
        message: `${item.name}: ${remaining} left (reorder at ${item.reorderLevel}).`,
      });
    }
  }

  await writeAudit({ actorId, action: "withdraw", entityType: "inventory_item", entityId: item.id, before: { onHand: item.onHand }, after: { onHand: remaining } });
  return { movement, remaining };
}

export async function resolveAlert(id: string, actorId?: string | null) {
  const db = await getDb();
  await db.update(inventoryAlerts).set({ status: "resolved" }).where(eq(inventoryAlerts.id, id));
  await writeAudit({ actorId, action: "resolve", entityType: "inventory_alert", entityId: id });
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
    totalItems,
    low,
    expiringSoon,
    critical,
    openAlerts: alerts.length,
    byCategory: Array.from(byCategory.entries()).map(([name, value]) => ({ name, value })),
  };
}
