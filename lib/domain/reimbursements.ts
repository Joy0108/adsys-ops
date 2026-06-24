import "server-only";
import { cache } from "react";
import { desc, eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import {
  expenses, orderPayments, purchaseOrders, reimbursementProviders, reimbursements, vendors,
} from "@/lib/db/schema";
import { writeAudit } from "./audit";

// ---------------------------------------------------------------- providers
async function _listProviders() {
  const db = await getDb();
  return db.select().from(reimbursementProviders).orderBy(reimbursementProviders.name);
}
// Deduped per request: Grants page + reimbursementStats() both call this.
export const listProviders = cache(_listProviders);

export async function addProvider(name: string, notes?: string | null, actorId?: string | null) {
  const db = await getDb();
  const [row] = await db.insert(reimbursementProviders).values({ name: name.trim(), notes: notes ?? undefined }).returning();
  await writeAudit({ actorId, action: "create", entityType: "reimbursement_provider", entityId: row.id, after: row });
  return row;
}

export async function removeProvider(id: string, actorId?: string | null) {
  const db = await getDb();
  await db.delete(reimbursementProviders).where(eq(reimbursementProviders.id, id));
  await writeAudit({ actorId, action: "delete", entityType: "reimbursement_provider", entityId: id });
}

// ---------------------------------------------------------------- reimbursements
async function _listReimbursements() {
  const db = await getDb();
  const rows = await db
    .select({
      id: reimbursements.id, providerId: reimbursements.providerId, providerName: reimbursementProviders.name,
      sourceType: reimbursements.sourceType, sourceId: reimbursements.sourceId, sourceLabel: reimbursements.sourceLabel,
      amount: reimbursements.amount, receivedDate: reimbursements.receivedDate, note: reimbursements.note,
      createdAt: reimbursements.createdAt,
    })
    .from(reimbursements)
    .leftJoin(reimbursementProviders, eq(reimbursements.providerId, reimbursementProviders.id))
    .orderBy(desc(reimbursements.receivedDate));
  return rows.map((r) => ({ ...r, amountNum: Number(r.amount) }));
}
// Deduped per request: Finance + Grants pages call this several times each.
export const listReimbursements = cache(_listReimbursements);

export type CreateReimbursementInput = {
  providerId: string;
  sourceType: "order_payment" | "expense";
  sourceId?: string | null;
  sourceLabel?: string | null;
  amount: number;
  receivedDate?: string | null;
  note?: string | null;
};

export async function createReimbursement(input: CreateReimbursementInput, actorId?: string | null) {
  const db = await getDb();
  const [row] = await db.insert(reimbursements).values({
    providerId: input.providerId, sourceType: input.sourceType, sourceId: input.sourceId ?? undefined,
    sourceLabel: input.sourceLabel ?? undefined, amount: String(input.amount.toFixed(2)),
    receivedDate: input.receivedDate ?? undefined, note: input.note ?? undefined, createdById: actorId ?? undefined,
  }).returning();
  await writeAudit({ actorId, action: "create", entityType: "reimbursement", entityId: row.id, after: { amount: row.amount } });
  return row;
}

export async function deleteReimbursement(id: string, actorId?: string | null) {
  const db = await getDb();
  await db.delete(reimbursements).where(eq(reimbursements.id, id));
  await writeAudit({ actorId, action: "delete", entityType: "reimbursement", entityId: id });
}

export async function reimbursementStats() {
  const [all, providers] = await Promise.all([listReimbursements(), listProviders()]);
  const total = all.reduce((s, r) => s + r.amountNum, 0);
  const byProviderMap = new Map<string, { name: string; value: number; count: number }>();
  for (const p of providers) byProviderMap.set(p.id, { name: p.name, value: 0, count: 0 });
  for (const r of all) {
    const k = r.providerId ?? "—";
    const cur = byProviderMap.get(k) ?? { name: r.providerName ?? "—", value: 0, count: 0 };
    cur.value += r.amountNum; cur.count += 1;
    byProviderMap.set(k, cur);
  }
  const byProvider = Array.from(byProviderMap.values()).sort((a, b) => b.value - a.value);
  return { total, count: all.length, providers: providers.length, byProvider };
}

/** Transactions that can be associated with a reimbursement: order payments + expenses. */
export async function listReimbursableTransactions() {
  const db = await getDb();
  const pays = await db
    .select({
      id: orderPayments.id, amount: orderPayments.amount, paidOn: orderPayments.paidOn,
      poId: purchaseOrders.poId, vendorName: vendors.name,
    })
    .from(orderPayments)
    .leftJoin(purchaseOrders, eq(orderPayments.orderId, purchaseOrders.id))
    .leftJoin(vendors, eq(purchaseOrders.vendorId, vendors.id))
    .orderBy(desc(orderPayments.paidOn));

  const exps = await db.select().from(expenses).orderBy(desc(expenses.expenseDate));

  return [
    ...pays.map((p) => ({
      sourceType: "order_payment" as const, sourceId: p.id, amount: Number(p.amount), date: p.paidOn,
      label: `Payment · ${p.poId ?? "order"}${p.vendorName ? ` · ${p.vendorName}` : ""}`,
    })),
    ...exps.map((e) => ({
      sourceType: "expense" as const, sourceId: e.id, amount: Number(e.amount), date: e.expenseDate,
      label: `Expense · ${e.description}`,
    })),
  ];
}
