import "server-only";
import { and, desc, eq, ilike, inArray } from "drizzle-orm";
import { getDb } from "@/lib/db";
import {
  departments, itemsMaster, orderItems, purchaseOrders, purchaseRequests, users, vendors,
} from "@/lib/db/schema";
import { writeAudit } from "./audit";
import { createInventoryItem, receiveStock, reverseStock } from "./inventory";

// ---------------------------------------------------------------- requests
export async function listPurchaseRequests(filters?: { status?: string; q?: string }) {
  const db = await getDb();
  const where = [];
  if (filters?.status) where.push(eq(purchaseRequests.status, filters.status as any));
  if (filters?.q) where.push(ilike(purchaseRequests.itemText, `%${filters.q}%`));
  return db
    .select({
      id: purchaseRequests.id, itemText: purchaseRequests.itemText, qty: purchaseRequests.qty,
      unit: purchaseRequests.unit, purpose: purchaseRequests.purpose, urgency: purchaseRequests.urgency,
      status: purchaseRequests.status, source: purchaseRequests.source, createdAt: purchaseRequests.createdAt,
      departmentName: departments.name, requestedByName: users.name,
    })
    .from(purchaseRequests)
    .leftJoin(departments, eq(purchaseRequests.departmentId, departments.id))
    .leftJoin(users, eq(purchaseRequests.requestedById, users.id))
    .where(where.length ? and(...where) : undefined)
    .orderBy(desc(purchaseRequests.createdAt));
}

export type CreatePurchaseRequestInput = {
  itemText: string; qty?: number | null; unit?: string | null; purpose?: string | null;
  departmentId?: string | null; requestedById?: string | null; urgency?: string; status?: string; source?: string;
};

export async function createPurchaseRequest(input: CreatePurchaseRequestInput, actorId?: string | null) {
  const db = await getDb();
  const [row] = await db.insert(purchaseRequests).values({
    itemText: input.itemText, qty: input.qty ?? undefined, unit: input.unit ?? undefined,
    purpose: input.purpose ?? undefined, departmentId: input.departmentId ?? undefined,
    requestedById: input.requestedById ?? undefined, urgency: (input.urgency as any) ?? "normal",
    status: (input.status as any) ?? "requested", source: (input.source as any) ?? "manual",
  }).returning();
  await writeAudit({ actorId, action: "create", entityType: "purchase_request", entityId: row.id, after: row });
  return row;
}

export async function updatePurchaseRequestStatus(id: string, status: string, actorId?: string | null) {
  const db = await getDb();
  const [before] = await db.select().from(purchaseRequests).where(eq(purchaseRequests.id, id));
  const [row] = await db.update(purchaseRequests).set({ status: status as any }).where(eq(purchaseRequests.id, id)).returning();
  await writeAudit({ actorId, action: "update", entityType: "purchase_request", entityId: id, before, after: row });
  return row;
}

// ---------------------------------------------------------------- vendors
export async function listVendors() {
  const db = await getDb();
  return db.select().from(vendors).orderBy(vendors.name);
}

export type CreateVendorInput = {
  name: string; contactPerson?: string | null; phone?: string | null; email?: string | null;
  city?: string | null; defaultPaymentTerms?: string | null; leadTimeDays?: number | null; notes?: string | null;
};

export async function createVendor(input: CreateVendorInput, actorId?: string | null) {
  const db = await getDb();
  const [row] = await db.insert(vendors).values({
    name: input.name, contactPerson: input.contactPerson ?? undefined, phone: input.phone ?? undefined,
    email: input.email ?? undefined, city: input.city ?? undefined,
    defaultPaymentTerms: input.defaultPaymentTerms ?? undefined,
    leadTimeDays: input.leadTimeDays ?? undefined, notes: input.notes ?? undefined,
  }).returning();
  await writeAudit({ actorId, action: "create", entityType: "vendor", entityId: row.id, after: row });
  return row;
}

export async function listItemsMaster(q?: string) {
  const db = await getDb();
  return db.select().from(itemsMaster).where(q ? ilike(itemsMaster.name, `%${q}%`) : undefined).orderBy(itemsMaster.name).limit(500);
}

// ---------------------------------------------------------------- orders
export type OrderLineInput = {
  inventoryItemId?: string | null;
  itemName: string;
  qty: number;
  unit?: string | null;
  unitCost?: number | null;
  // for a brand-new inventory item created from the order:
  newCategory?: string | null;
  newLocation?: string | null;
  newSku?: string | null;
};

export type CreateOrderInput = {
  poId?: string | null;
  vendorId?: string | null;
  status?: string; // 'draft' | 'ordered' | 'delivered'
  poDate?: string | null;
  expDelivery?: string | null;
  paymentTerms?: string | null;
  notes?: string | null;
  items: OrderLineInput[];
};

export async function listOrders(filters?: { status?: string }) {
  const db = await getDb();
  const headers = await db
    .select({
      id: purchaseOrders.id, poId: purchaseOrders.poId, vendorId: purchaseOrders.vendorId,
      vendorName: vendors.name, poDate: purchaseOrders.poDate, expDelivery: purchaseOrders.expDelivery,
      deliveredOn: purchaseOrders.deliveredOn, status: purchaseOrders.status, paymentTerms: purchaseOrders.paymentTerms,
      pocText: purchaseOrders.pocText, notes: purchaseOrders.notes, appliedToInventory: purchaseOrders.appliedToInventory,
      createdAt: purchaseOrders.createdAt,
    })
    .from(purchaseOrders)
    .leftJoin(vendors, eq(purchaseOrders.vendorId, vendors.id))
    .where(filters?.status ? eq(purchaseOrders.status, filters.status as any) : undefined)
    .orderBy(desc(purchaseOrders.createdAt), desc(purchaseOrders.poDate));

  if (headers.length === 0) return [];
  const ids = headers.map((h) => h.id);
  const lines = await db.select().from(orderItems).where(inArray(orderItems.orderId, ids));
  const byOrder = new Map<string, typeof lines>();
  for (const l of lines) {
    if (!byOrder.has(l.orderId)) byOrder.set(l.orderId, [] as any);
    byOrder.get(l.orderId)!.push(l);
  }
  return headers.map((h) => {
    const its = byOrder.get(h.id) ?? [];
    const total = its.reduce((s, i) => s + (i.qty ?? 0) * Number(i.unitCost ?? 0), 0);
    return { ...h, items: its, itemCount: its.length, total };
  });
}

export async function createOrder(input: CreateOrderInput, actorId?: string | null) {
  const db = await getDb();
  const status = input.status ?? "ordered";
  const [order] = await db.insert(purchaseOrders).values({
    poId: input.poId ?? undefined,
    vendorId: input.vendorId ?? undefined,
    poDate: input.poDate ?? new Date().toISOString().slice(0, 10),
    expDelivery: input.expDelivery ?? undefined,
    paymentTerms: input.paymentTerms ?? undefined,
    notes: input.notes ?? undefined,
    status: status as any,
    appliedToInventory: false,
    createdBy: actorId ?? undefined,
  }).returning();

  for (const it of input.items) {
    await db.insert(orderItems).values({
      orderId: order.id,
      inventoryItemId: it.inventoryItemId ?? undefined,
      itemName: it.itemName,
      qty: it.qty ?? 1,
      unit: it.unit ?? undefined,
      unitCost: it.unitCost != null ? String(it.unitCost) : undefined,
      newCategory: it.newCategory ?? undefined,
      newLocation: it.newLocation ?? undefined,
      newSku: it.newSku ?? undefined,
      createdInventory: false,
    });
  }
  await writeAudit({ actorId, action: "create", entityType: "purchase_order", entityId: order.id, after: order });

  if (status === "delivered") await applyDelivery(order.id, actorId);
  return order;
}

/** Apply an order's lines to inventory: existing items get stock; new items get created. */
async function applyDelivery(orderId: string, actorId?: string | null) {
  const db = await getDb();
  const [order] = await db.select().from(purchaseOrders).where(eq(purchaseOrders.id, orderId));
  if (!order || order.appliedToInventory) return;
  const lines = await db.select().from(orderItems).where(eq(orderItems.orderId, orderId));
  const tag = order.poId ? `order ${order.poId}` : "an order";

  for (const line of lines) {
    if (line.inventoryItemId) {
      await receiveStock(line.inventoryItemId, line.qty, `Received via ${tag}`, actorId);
    } else {
      const created = await createInventoryItem(
        {
          name: line.itemName, sku: line.newSku ?? null, category: line.newCategory ?? null,
          location: line.newLocation ?? null, unit: line.unit ?? null, onHand: line.qty, reorderLevel: 1,
        },
        actorId,
      );
      await db.update(orderItems).set({ inventoryItemId: created.id, createdInventory: true }).where(eq(orderItems.id, line.id));
    }
  }
  await db.update(purchaseOrders)
    .set({ appliedToInventory: true, deliveredOn: new Date().toISOString().slice(0, 10) })
    .where(eq(purchaseOrders.id, orderId));
}

/** Reverse a previously-applied delivery (order moved out of "delivered"). */
async function reverseDelivery(orderId: string, actorId?: string | null) {
  const db = await getDb();
  const [order] = await db.select().from(purchaseOrders).where(eq(purchaseOrders.id, orderId));
  if (!order || !order.appliedToInventory) return;
  const lines = await db.select().from(orderItems).where(eq(orderItems.orderId, orderId));
  const tag = order.poId ? `order ${order.poId}` : "an order";
  for (const line of lines) {
    if (line.inventoryItemId) await reverseStock(line.inventoryItemId, line.qty, `Reversed ${tag}`, actorId);
  }
  await db.update(purchaseOrders).set({ appliedToInventory: false, deliveredOn: null }).where(eq(purchaseOrders.id, orderId));
}

export async function updateOrderStatus(orderId: string, status: string, actorId?: string | null) {
  const db = await getDb();
  const [before] = await db.select().from(purchaseOrders).where(eq(purchaseOrders.id, orderId));
  if (!before) throw new Error("Order not found");

  if (status === "delivered" && !before.appliedToInventory) await applyDelivery(orderId, actorId);
  if (status !== "delivered" && before.appliedToInventory) await reverseDelivery(orderId, actorId);

  const [row] = await db.update(purchaseOrders).set({ status: status as any }).where(eq(purchaseOrders.id, orderId)).returning();
  await writeAudit({ actorId, action: "status", entityType: "purchase_order", entityId: orderId, before, after: row });
  return row;
}

export async function deleteOrder(orderId: string, actorId?: string | null) {
  const db = await getDb();
  const [before] = await db.select().from(purchaseOrders).where(eq(purchaseOrders.id, orderId));
  if (before?.appliedToInventory) await reverseDelivery(orderId, actorId);
  await db.delete(purchaseOrders).where(eq(purchaseOrders.id, orderId)); // order_items cascade
  await writeAudit({ actorId, action: "delete", entityType: "purchase_order", entityId: orderId, before });
}

export async function procurementStats() {
  const prs = await listPurchaseRequests();
  const orders = await listOrders();
  const pendingRequests = prs.filter((p) => p.status === "requested" || p.status === "in_review").length;
  const activeOrders = orders.filter((o) => o.status === "ordered").length;
  const delivered = orders.filter((o) => o.status === "delivered").length;

  const spendByVendor = new Map<string, number>();
  let totalSpend = 0;
  for (const o of orders) {
    if (o.status === "cancelled") continue;
    const v = o.vendorName ?? "Unknown";
    spendByVendor.set(v, (spendByVendor.get(v) ?? 0) + o.total);
    totalSpend += o.total;
  }
  const topVendors = Array.from(spendByVendor.entries())
    .map(([name, value]) => ({ name, value }))
    .filter((x) => x.value > 0)
    .sort((a, b) => b.value - a.value)
    .slice(0, 6);

  return { pendingRequests, activeOrders, delivered, totalSpend, topVendors, totalOrders: orders.length, totalRequests: prs.length };
}
