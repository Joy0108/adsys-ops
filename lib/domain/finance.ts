import "server-only";
import { desc, eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { cashEntries, departments, orderPayments, purchaseOrders, vendors } from "@/lib/db/schema";
import { writeAudit } from "./audit";
import { listOrders } from "./procurement";

// --- funds / cash -----------------------------------------------------------
export async function addFunds(
  input: { amount: number; entryDate: string; note?: string | null; kind?: string },
  actorId?: string | null,
) {
  const db = await getDb();
  const [row] = await db.insert(cashEntries).values({
    amount: String(input.amount.toFixed(2)), entryDate: input.entryDate,
    kind: input.kind ?? "funds", note: input.note ?? undefined, createdById: actorId ?? undefined,
  }).returning();
  await writeAudit({ actorId, action: "create", entityType: "cash_entry", entityId: row.id, after: row });
  return row;
}

export async function listCashEntries() {
  const db = await getDb();
  return db.select().from(cashEntries).orderBy(desc(cashEntries.entryDate));
}

export async function deleteCashEntry(id: string, actorId?: string | null) {
  const db = await getDb();
  await db.delete(cashEntries).where(eq(cashEntries.id, id));
  await writeAudit({ actorId, action: "delete", entityType: "cash_entry", entityId: id });
}

// --- detailed payments (joined to order → vendor + department) --------------
export type PaymentDetail = {
  id: string;
  paidOn: string;
  amount: number;
  orderId: string;
  poId: string | null;
  vendorName: string | null;
  departmentName: string | null;
  note: string | null;
};

async function paymentsDetailed(): Promise<PaymentDetail[]> {
  const db = await getDb();
  const rows = await db
    .select({
      id: orderPayments.id, paidOn: orderPayments.paidOn, amount: orderPayments.amount,
      orderId: orderPayments.orderId, note: orderPayments.note,
      poId: purchaseOrders.poId, vendorName: vendors.name, departmentName: departments.name,
    })
    .from(orderPayments)
    .leftJoin(purchaseOrders, eq(orderPayments.orderId, purchaseOrders.id))
    .leftJoin(vendors, eq(purchaseOrders.vendorId, vendors.id))
    .leftJoin(departments, eq(purchaseOrders.departmentId, departments.id))
    .orderBy(desc(orderPayments.paidOn));
  return rows.map((r) => ({ ...r, amount: Number(r.amount) }));
}

function groupSum<T>(rows: T[], key: (r: T) => string, val: (r: T) => number) {
  const m = new Map<string, number>();
  for (const r of rows) m.set(key(r), (m.get(key(r)) ?? 0) + val(r));
  return m;
}

// --- summary ----------------------------------------------------------------
export async function financeSummary() {
  const [funds, pays, orders] = await Promise.all([listCashEntries(), paymentsDetailed(), listOrders()]);

  const totalFunds = funds.reduce((s, f) => s + Number(f.amount), 0);
  const totalPaid = pays.reduce((s, p) => s + p.amount, 0);
  const netBalance = totalFunds - totalPaid;
  const pendingPayments = orders.reduce((s, o) => s + (o.status === "cancelled" ? 0 : o.remaining), 0);

  const byDeptMap = groupSum(pays, (p) => p.departmentName ?? "Unassigned", (p) => p.amount);
  const expensesByDepartment = Array.from(byDeptMap.entries())
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value);

  const byMonthMap = groupSum(pays, (p) => p.paidOn.slice(0, 7), (p) => p.amount);
  const monthlyTrend = Array.from(byMonthMap.entries())
    .map(([month, value]) => ({ month, value }))
    .sort((a, b) => a.month.localeCompare(b.month))
    .slice(-12);

  return {
    totalFunds, totalPaid, netBalance, pendingPayments,
    expensesByDepartment, monthlyTrend,
    recentPayments: pays.slice(0, 8),
  };
}

/** Distinct months (YYYY-MM) that have payments, newest first — for the picker. */
export async function availableMonths(): Promise<string[]> {
  const pays = await paymentsDetailed();
  return Array.from(new Set(pays.map((p) => p.paidOn.slice(0, 7)))).sort((a, b) => b.localeCompare(a));
}

/** All expenses (actual installments paid) in a given YYYY-MM, by department. */
export async function monthlyExpenses(month: string) {
  const pays = (await paymentsDetailed()).filter((p) => p.paidOn.startsWith(month));
  const total = pays.reduce((s, p) => s + p.amount, 0);
  const byDeptMap = groupSum(pays, (p) => p.departmentName ?? "Unassigned", (p) => p.amount);
  const byDepartment = Array.from(byDeptMap.entries())
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value);
  return { month, total, byDepartment, payments: pays };
}

/** Expenses (actual installments paid) within a custom [start, end] date range (inclusive). */
export async function expensesInRange(start: string, end: string) {
  const lo = start <= end ? start : end;
  const hi = start <= end ? end : start;
  const pays = (await paymentsDetailed()).filter((p) => p.paidOn >= lo && p.paidOn <= hi);
  const total = pays.reduce((s, p) => s + p.amount, 0);
  const byDeptMap = groupSum(pays, (p) => p.departmentName ?? "Unassigned", (p) => p.amount);
  const byDepartment = Array.from(byDeptMap.entries())
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value);
  return { start: lo, end: hi, total, byDepartment, payments: pays };
}
