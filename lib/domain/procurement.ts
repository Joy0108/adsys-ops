import "server-only";
import { cache } from "react";
import { and, desc, eq, ilike, inArray } from "drizzle-orm";
import { getDb } from "@/lib/db";
import {
  departments, itemsMaster, orderItems, orderPayments, purchaseOrders, purchaseRequests, users, vendors,
} from "@/lib/db/schema";
import { writeAudit } from "./audit";
import { createInventoryItem, receiveStock, reverseStock } from "./inventory";
import { setItemDepartments } from "./item-departments";
import { csvDate, csvNum, rowGetter } from "@/lib/csv";

// Deduped per request so the dashboard/insights don't re-query the same lists.
export const listPurchaseRequests = cache(_listPurchaseRequests);
export const listOrders = cache(_listOrders);

// ---------------------------------------------------------------- requests
async function _listPurchaseRequests(filters?: { status?: string; q?: string }) {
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
  departmentId?: string | null; departmentIds?: string[]; requestedById?: string | null;
  urgency?: string; status?: string; source?: string;
};

export async function createPurchaseRequest(input: CreatePurchaseRequestInput, actorId?: string | null) {
  const db = await getDb();
  const deptIds = input.departmentIds?.length ? input.departmentIds : input.departmentId ? [input.departmentId] : [];
  const [row] = await db.insert(purchaseRequests).values({
    itemText: input.itemText, qty: input.qty ?? undefined, unit: input.unit ?? undefined,
    purpose: input.purpose ?? undefined, departmentId: deptIds[0] ?? undefined,
    requestedById: input.requestedById ?? undefined, urgency: (input.urgency as any) ?? "normal",
    status: (input.status as any) ?? "requested", source: (input.source as any) ?? "manual",
  }).returning();
  if (deptIds.length) await setItemDepartments("purchase_request", row.id, deptIds);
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
// (vendor create/update + management stats live in lib/domain/vendors.ts)
export async function listVendors() {
  const db = await getDb();
  return db.select().from(vendors).orderBy(vendors.name);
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
  departmentId?: string | null;
  departmentIds?: string[];
  status?: string; // 'draft' | 'ordered' | 'delivered'
  poDate?: string | null;
  expDelivery?: string | null;
  paymentTerms?: string | null;
  notes?: string | null;
  items: OrderLineInput[];
};

async function _listOrders(filters?: { status?: string; vendorId?: string }) {
  const db = await getDb();
  const where = [];
  if (filters?.status) where.push(eq(purchaseOrders.status, filters.status as any));
  if (filters?.vendorId) where.push(eq(purchaseOrders.vendorId, filters.vendorId));
  const headers = await db
    .select({
      id: purchaseOrders.id, poId: purchaseOrders.poId, vendorId: purchaseOrders.vendorId,
      vendorName: vendors.name, departmentId: purchaseOrders.departmentId, departmentName: departments.name,
      poDate: purchaseOrders.poDate, expDelivery: purchaseOrders.expDelivery,
      deliveredOn: purchaseOrders.deliveredOn, status: purchaseOrders.status, paymentTerms: purchaseOrders.paymentTerms,
      pocText: purchaseOrders.pocText, notes: purchaseOrders.notes, appliedToInventory: purchaseOrders.appliedToInventory,
      approvalStatus: purchaseOrders.approvalStatus, approvedAt: purchaseOrders.approvedAt,
      createdAt: purchaseOrders.createdAt,
    })
    .from(purchaseOrders)
    .leftJoin(vendors, eq(purchaseOrders.vendorId, vendors.id))
    .leftJoin(departments, eq(purchaseOrders.departmentId, departments.id))
    .where(where.length ? and(...where) : undefined)
    .orderBy(desc(purchaseOrders.createdAt), desc(purchaseOrders.poDate));

  if (headers.length === 0) return [];
  const ids = headers.map((h) => h.id);
  const lines = await db.select().from(orderItems).where(inArray(orderItems.orderId, ids));
  const pays = await db.select().from(orderPayments).where(inArray(orderPayments.orderId, ids));

  const byOrder = new Map<string, typeof lines>();
  for (const l of lines) {
    if (!byOrder.has(l.orderId)) byOrder.set(l.orderId, [] as any);
    byOrder.get(l.orderId)!.push(l);
  }
  const paidByOrder = new Map<string, number>();
  for (const p of pays) paidByOrder.set(p.orderId, (paidByOrder.get(p.orderId) ?? 0) + Number(p.amount));

  return headers.map((h) => {
    const its = byOrder.get(h.id) ?? [];
    const total = its.reduce((s, i) => s + (i.qty ?? 0) * Number(i.unitCost ?? 0), 0);
    const paid = paidByOrder.get(h.id) ?? 0;
    const remaining = Math.max(0, total - paid);
    return { ...h, items: its, itemCount: its.length, total, paid, remaining };
  });
}

export async function createOrder(input: CreateOrderInput, actorId?: string | null) {
  const db = await getDb();
  // New orders ALWAYS start as a draft awaiting approval — they cannot be created
  // directly as ordered/delivered. Approval happens in the Approvals tab.
  const deptIds = input.departmentIds?.length ? input.departmentIds : input.departmentId ? [input.departmentId] : [];
  const [order] = await db.insert(purchaseOrders).values({
    poId: input.poId ?? undefined,
    vendorId: input.vendorId ?? undefined,
    departmentId: deptIds[0] ?? undefined,
    poDate: input.poDate ?? new Date().toISOString().slice(0, 10),
    expDelivery: input.expDelivery ?? undefined,
    paymentTerms: input.paymentTerms ?? undefined,
    notes: input.notes ?? undefined,
    status: "draft",
    approvalStatus: "pending",
    appliedToInventory: false,
    createdBy: actorId ?? undefined,
  }).returning();
  if (deptIds.length) await setItemDepartments("order", order.id, deptIds);

  // One bulk insert instead of one DB round-trip per line item.
  if (input.items.length) {
    await db.insert(orderItems).values(
      input.items.map((it) => ({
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
      })),
    );
  }
  await writeAudit({ actorId, action: "create", entityType: "purchase_order", entityId: order.id, after: order });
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

export class NotApprovedError extends Error {
  constructor() {
    super("This order has not been approved yet. Get it approved in the Approvals tab before converting it to ordered.");
    this.name = "NotApprovedError";
  }
}

export async function updateOrderStatus(orderId: string, status: string, actorId?: string | null) {
  const db = await getDb();
  const [before] = await db.select().from(purchaseOrders).where(eq(purchaseOrders.id, orderId));
  if (!before) throw new Error("Order not found");

  // approval gate: a draft can only move to ordered/delivered once approved.
  const leavingDraft = before.status === "draft" && (status === "ordered" || status === "delivered");
  if (leavingDraft && before.approvalStatus !== "approved") throw new NotApprovedError();

  if (status === "delivered" && !before.appliedToInventory) await applyDelivery(orderId, actorId);
  if (status !== "delivered" && before.appliedToInventory) await reverseDelivery(orderId, actorId);

  const [row] = await db.update(purchaseOrders).set({ status: status as any }).where(eq(purchaseOrders.id, orderId)).returning();
  await writeAudit({ actorId, action: "status", entityType: "purchase_order", entityId: orderId, before, after: row });
  return row;
}

// ---------------------------------------------------------------- approvals
export async function listPendingApprovals() {
  return (await listOrders()).filter((o) => o.approvalStatus === "pending" && o.status === "draft");
}

export async function decideOrderApproval(
  orderId: string, decision: "approved" | "rejected", actorId?: string | null,
) {
  const db = await getDb();
  const [before] = await db.select().from(purchaseOrders).where(eq(purchaseOrders.id, orderId));
  if (!before) throw new Error("Order not found");
  const [row] = await db
    .update(purchaseOrders)
    .set({ approvalStatus: decision, approvedById: actorId ?? null, approvedAt: new Date() })
    .where(eq(purchaseOrders.id, orderId))
    .returning();
  await writeAudit({ actorId, action: decision, entityType: "purchase_order", entityId: orderId, before, after: row });
  return row;
}

export async function approvalStats() {
  const orders = await listOrders();
  const pending = orders.filter((o) => o.approvalStatus === "pending" && o.status === "draft").length;
  const approved = orders.filter((o) => o.approvalStatus === "approved").length;
  const rejected = orders.filter((o) => o.approvalStatus === "rejected").length;
  return { pending, approved, rejected };
}

export async function deleteOrder(orderId: string, actorId?: string | null) {
  const db = await getDb();
  const [before] = await db.select().from(purchaseOrders).where(eq(purchaseOrders.id, orderId));
  if (before?.appliedToInventory) await reverseDelivery(orderId, actorId);
  await db.delete(purchaseOrders).where(eq(purchaseOrders.id, orderId)); // order_items + payments cascade
  await writeAudit({ actorId, action: "delete", entityType: "purchase_order", entityId: orderId, before });
}

/** Edit an order. Header fields always editable; line items only while NOT yet
 *  delivered (applied to inventory). Status transitions sync/reverse inventory. */
export async function updateOrder(orderId: string, input: Partial<CreateOrderInput>, actorId?: string | null) {
  const db = await getDb();
  const [before] = await db.select().from(purchaseOrders).where(eq(purchaseOrders.id, orderId));
  if (!before) throw new Error("Order not found");

  await db.update(purchaseOrders).set({
    ...(input.poId !== undefined ? { poId: input.poId ?? null } : {}),
    ...(input.vendorId !== undefined ? { vendorId: input.vendorId ?? null } : {}),
    ...(input.departmentId !== undefined ? { departmentId: input.departmentId ?? null } : {}),
    ...(input.poDate !== undefined ? { poDate: input.poDate ?? null } : {}),
    ...(input.expDelivery !== undefined ? { expDelivery: input.expDelivery ?? null } : {}),
    ...(input.paymentTerms !== undefined ? { paymentTerms: input.paymentTerms ?? null } : {}),
    ...(input.notes !== undefined ? { notes: input.notes ?? null } : {}),
    ...(input.departmentIds?.length ? { departmentId: input.departmentIds[0] } : {}),
  }).where(eq(purchaseOrders.id, orderId));

  if (input.departmentIds) await setItemDepartments("order", orderId, input.departmentIds);

  // replace line items only when the order hasn't been applied to inventory
  if (input.items && !before.appliedToInventory) {
    await db.delete(orderItems).where(eq(orderItems.orderId, orderId));
    if (input.items.length) {
      await db.insert(orderItems).values(
        input.items.map((it) => ({
          orderId, inventoryItemId: it.inventoryItemId ?? undefined, itemName: it.itemName,
          qty: it.qty ?? 1, unit: it.unit ?? undefined,
          unitCost: it.unitCost != null ? String(it.unitCost) : undefined,
          newCategory: it.newCategory ?? undefined, newLocation: it.newLocation ?? undefined,
          newSku: it.newSku ?? undefined, createdInventory: false,
        })),
      );
    }
  }

  // status transition (after items are in place so delivery applies the new lines)
  if (input.status && input.status !== before.status) {
    if (input.status === "delivered" && !before.appliedToInventory) await applyDelivery(orderId, actorId);
    if (input.status !== "delivered" && before.appliedToInventory) await reverseDelivery(orderId, actorId);
    await db.update(purchaseOrders).set({ status: input.status as any }).where(eq(purchaseOrders.id, orderId));
  }

  const [after] = await db.select().from(purchaseOrders).where(eq(purchaseOrders.id, orderId));
  await writeAudit({ actorId, action: "update", entityType: "purchase_order", entityId: orderId, before, after });
  return after;
}

// ---------------------------------------------------------------- payments
export async function listOrderPayments(orderId: string) {
  const db = await getDb();
  return db.select().from(orderPayments).where(eq(orderPayments.orderId, orderId)).orderBy(desc(orderPayments.paidOn));
}

/** Record a dated installment payment against an order (never a typed running total). */
export async function addOrderPayment(
  input: { orderId: string; paidOn: string; amount: number; note?: string | null },
  actorId?: string | null,
) {
  if (!(input.amount > 0)) throw new Error("Payment amount must be positive.");
  const db = await getDb();
  const [row] = await db.insert(orderPayments).values({
    orderId: input.orderId, paidOn: input.paidOn, amount: String(input.amount.toFixed(2)),
    note: input.note ?? undefined, createdById: actorId ?? undefined,
  }).returning();
  await writeAudit({ actorId, action: "create", entityType: "order_payment", entityId: row.id, after: row });
  return row;
}

export async function deleteOrderPayment(id: string, actorId?: string | null) {
  const db = await getDb();
  await db.delete(orderPayments).where(eq(orderPayments.id, id));
  await writeAudit({ actorId, action: "delete", entityType: "order_payment", entityId: id });
}

/** Reset to null: wipe every payment logged against an order (paid -> 0). */
export async function clearOrderPayments(orderId: string, actorId?: string | null) {
  const db = await getDb();
  const before = await db.select().from(orderPayments).where(eq(orderPayments.orderId, orderId));
  await db.delete(orderPayments).where(eq(orderPayments.orderId, orderId));
  await writeAudit({ actorId, action: "reset", entityType: "order_payment", entityId: orderId, before, after: { cleared: before.length } });
  return { cleared: before.length };
}

/** Edit an existing installment (amount / date / note). Recomputes everywhere. */
export async function updateOrderPayment(
  id: string,
  patch: { amount?: number; paidOn?: string; note?: string | null },
  actorId?: string | null,
) {
  if (patch.amount !== undefined && !(patch.amount > 0)) throw new Error("Payment amount must be positive.");
  const db = await getDb();
  const [before] = await db.select().from(orderPayments).where(eq(orderPayments.id, id));
  if (!before) throw new Error("Payment not found.");
  const [row] = await db.update(orderPayments).set({
    ...(patch.amount !== undefined ? { amount: String(patch.amount.toFixed(2)) } : {}),
    ...(patch.paidOn !== undefined ? { paidOn: patch.paidOn } : {}),
    ...(patch.note !== undefined ? { note: patch.note ?? null } : {}),
  }).where(eq(orderPayments.id, id)).returning();
  await writeAudit({ actorId, action: "update", entityType: "order_payment", entityId: id, before, after: row });
  return row;
}

export const ORDER_IMPORT_HEADERS = [
  "PO ID", "Vendor", "Department", "Item", "Qty", "Unit", "Unit cost", "Status", "Order date", "Expected delivery", "Payment terms",
];

/** Bulk-import orders. Rows sharing a PO ID become one order with many line items
 *  (blank PO ID = its own order). Vendors/departments matched by name (vendors
 *  are created if missing). Imported orders are recorded with their given status;
 *  "delivered" rows are marked settled-to-inventory WITHOUT changing stock counts
 *  (historical import — adjust stock via withdrawals/new orders if needed). */
export async function importOrders(rows: Record<string, string>[], actorId?: string | null) {
  const db = await getDb();
  const vrows = await db.select({ id: vendors.id, name: vendors.name }).from(vendors);
  const vendorByName = new Map(vrows.map((v) => [v.name.toLowerCase(), v.id]));
  const drows = await db.select({ id: departments.id, name: departments.name }).from(departments);
  const deptByName = new Map(drows.map((d) => [d.name.toLowerCase(), d.id]));

  async function resolveVendor(name: string): Promise<string | null> {
    if (!name) return null;
    const k = name.toLowerCase();
    const hit = vendorByName.get(k);
    if (hit) return hit;
    const [v] = await db.insert(vendors).values({ name }).returning();
    vendorByName.set(k, v.id);
    return v.id;
  }

  // group rows by PO ID (blank => its own order)
  const groups = new Map<string, Record<string, string>[]>();
  let blank = 0;
  for (const row of rows) {
    const pid = rowGetter(row)("po id", "poid", "po", "order id");
    const key = pid ? `po:${pid}` : `_${blank++}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(row);
  }

  const valid = new Set(["draft", "ordered", "delivered", "cancelled"]);
  let created = 0, lines = 0, skipped = 0;
  const errors: string[] = [];
  let gi = 0;
  for (const grp of Array.from(groups.values())) {
    gi++;
    const hg = rowGetter(grp[0]);
    const itemRows = grp.map((r) => rowGetter(r)).filter((g) => g("item", "item name", "product"));
    if (itemRows.length === 0) { skipped++; continue; }
    try {
      const vendorId = await resolveVendor(hg("vendor", "vendor name"));
      const deptId = deptByName.get(hg("department").toLowerCase()) ?? null;
      let status = hg("status").toLowerCase();
      if (!valid.has(status)) status = "ordered";
      const today = new Date().toISOString().slice(0, 10);
      const [order] = await db.insert(purchaseOrders).values({
        poId: hg("po id", "poid", "po", "order id") || undefined,
        vendorId: vendorId ?? undefined,
        departmentId: deptId ?? undefined,
        poDate: csvDate(hg("order date", "po date", "date")) ?? today,
        expDelivery: csvDate(hg("expected delivery", "expected", "exp delivery")) ?? undefined,
        paymentTerms: hg("payment terms") || undefined,
        status: status as any,
        approvalStatus: status === "draft" ? "pending" : "approved",
        approvedAt: status === "draft" ? undefined : new Date(),
        appliedToInventory: status === "delivered",
        deliveredOn: status === "delivered" ? (csvDate(hg("delivered on", "delivered")) ?? today) : undefined,
        createdBy: actorId ?? undefined,
      }).returning();
      if (deptId) await setItemDepartments("order", order.id, [deptId]);
      // Bulk-insert this order's line items (itemRows is non-empty here).
      await db.insert(orderItems).values(
        itemRows.map((g) => {
          const cost = csvNum(g("unit cost", "unitcost", "cost", "price"));
          return {
            orderId: order.id,
            itemName: g("item", "item name", "product"),
            qty: csvNum(g("qty", "quantity")) ?? 1,
            unit: g("unit") || undefined,
            unitCost: cost != null ? String(cost) : undefined,
            createdInventory: false,
          };
        }),
      );
      lines += itemRows.length;
      created++;
    } catch (e) {
      errors.push(`Order ${gi}: ${(e as Error).message}`);
    }
  }
  await writeAudit({ actorId, action: "import", entityType: "purchase_order", after: { created, lines } });
  return { created, skipped, errors: errors.slice(0, 25) };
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

  const totalPaid = orders.reduce((s, o) => s + (o.status === "cancelled" ? 0 : o.paid), 0);
  const pendingPayments = orders.reduce((s, o) => s + (o.status === "cancelled" ? 0 : o.remaining), 0);

  return {
    pendingRequests, activeOrders, delivered, totalSpend, topVendors,
    totalOrders: orders.length, totalRequests: prs.length, totalPaid, pendingPayments,
  };
}
