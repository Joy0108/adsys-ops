import "server-only";
import { and, desc, eq, ilike, or } from "drizzle-orm";
import { getDb } from "@/lib/db";
import {
  departments, itemsMaster, purchaseOrders, purchaseRequests, users, vendors,
} from "@/lib/db/schema";
import { writeAudit } from "./audit";

// ---------------------------------------------------------------- requests
export async function listPurchaseRequests(filters?: { status?: string; q?: string }) {
  const db = await getDb();
  const where = [];
  if (filters?.status) where.push(eq(purchaseRequests.status, filters.status as any));
  if (filters?.q) where.push(ilike(purchaseRequests.itemText, `%${filters.q}%`));
  return db
    .select({
      id: purchaseRequests.id,
      itemText: purchaseRequests.itemText,
      qty: purchaseRequests.qty,
      unit: purchaseRequests.unit,
      purpose: purchaseRequests.purpose,
      urgency: purchaseRequests.urgency,
      status: purchaseRequests.status,
      source: purchaseRequests.source,
      createdAt: purchaseRequests.createdAt,
      departmentName: departments.name,
      requestedByName: users.name,
    })
    .from(purchaseRequests)
    .leftJoin(departments, eq(purchaseRequests.departmentId, departments.id))
    .leftJoin(users, eq(purchaseRequests.requestedById, users.id))
    .where(where.length ? and(...where) : undefined)
    .orderBy(desc(purchaseRequests.createdAt));
}

export type CreatePurchaseRequestInput = {
  itemText: string;
  qty?: number | null;
  unit?: string | null;
  purpose?: string | null;
  departmentId?: string | null;
  requestedById?: string | null;
  urgency?: string;
  status?: string;
  source?: string;
  sourceRef?: string | null;
};

export async function createPurchaseRequest(input: CreatePurchaseRequestInput, actorId?: string | null) {
  const db = await getDb();
  const [row] = await db
    .insert(purchaseRequests)
    .values({
      itemText: input.itemText,
      qty: input.qty ?? undefined,
      unit: input.unit ?? undefined,
      purpose: input.purpose ?? undefined,
      departmentId: input.departmentId ?? undefined,
      requestedById: input.requestedById ?? undefined,
      urgency: (input.urgency as any) ?? "normal",
      status: (input.status as any) ?? "requested",
      source: (input.source as any) ?? "manual",
      sourceRef: input.sourceRef ?? undefined,
    })
    .returning();
  await writeAudit({ actorId, action: "create", entityType: "purchase_request", entityId: row.id, after: row });
  return row;
}

export async function updatePurchaseRequestStatus(id: string, status: string, actorId?: string | null) {
  const db = await getDb();
  const [before] = await db.select().from(purchaseRequests).where(eq(purchaseRequests.id, id));
  const [row] = await db
    .update(purchaseRequests)
    .set({ status: status as any })
    .where(eq(purchaseRequests.id, id))
    .returning();
  await writeAudit({ actorId, action: "update", entityType: "purchase_request", entityId: id, before, after: row });
  return row;
}

// ---------------------------------------------------------------- orders
export async function listPurchaseOrders(filters?: { status?: string; q?: string }) {
  const db = await getDb();
  const where = [];
  if (filters?.status) where.push(eq(purchaseOrders.status, filters.status as any));
  if (filters?.q) where.push(or(ilike(purchaseOrders.zohoPoId, `%${filters.q}%`)));
  return db
    .select({
      id: purchaseOrders.id,
      zohoPoId: purchaseOrders.zohoPoId,
      poDate: purchaseOrders.poDate,
      unitCost: purchaseOrders.unitCost,
      totalValue: purchaseOrders.totalValue,
      paymentTerms: purchaseOrders.paymentTerms,
      pocText: purchaseOrders.pocText,
      leadTimeDays: purchaseOrders.leadTimeDays,
      expDelivery: purchaseOrders.expDelivery,
      deliveredOn: purchaseOrders.deliveredOn,
      status: purchaseOrders.status,
      vendorName: vendors.name,
    })
    .from(purchaseOrders)
    .leftJoin(vendors, eq(purchaseOrders.vendorId, vendors.id))
    .orderBy(desc(purchaseOrders.poDate));
}

export async function listVendors() {
  const db = await getDb();
  return db.select().from(vendors).orderBy(vendors.name);
}

export async function listItemsMaster(q?: string) {
  const db = await getDb();
  return db
    .select()
    .from(itemsMaster)
    .where(q ? ilike(itemsMaster.name, `%${q}%`) : undefined)
    .orderBy(itemsMaster.name)
    .limit(500);
}

export async function procurementStats() {
  const prs = await listPurchaseRequests();
  const pos = await listPurchaseOrders();
  const pendingRequests = prs.filter((p) => p.status === "requested" || p.status === "in_review").length;
  const activePOs = pos.filter((p) => p.status === "ordered" || p.status === "approved").length;
  const delivered = pos.filter((p) => p.status === "delivered").length;

  // spend by vendor (delivered + ordered)
  const spendByVendor = new Map<string, number>();
  let totalSpend = 0;
  for (const po of pos) {
    const v = po.vendorName ?? "Unknown";
    const amt = Number(po.totalValue ?? 0);
    if (!Number.isNaN(amt)) {
      spendByVendor.set(v, (spendByVendor.get(v) ?? 0) + amt);
      totalSpend += amt;
    }
  }
  const topVendors = Array.from(spendByVendor.entries())
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 6);

  return { pendingRequests, activePOs, delivered, totalSpend, topVendors, totalPOs: pos.length, totalRequests: prs.length };
}
