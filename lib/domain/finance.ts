import "server-only";
import { cache } from "react";
import { desc, eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { cashEntries, departments, orderPayments, purchaseOrders, vendors } from "@/lib/db/schema";
import { writeAudit } from "./audit";
import { listOrders } from "./procurement";
import { listExpenses } from "./expenses";
import { getItemDepartments, type DeptRef } from "./item-departments";
import { listReimbursements } from "./reimbursements";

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

async function _listCashEntries() {
  const db = await getDb();
  return db.select().from(cashEntries).orderBy(desc(cashEntries.entryDate));
}
// Deduped per request: called by the Finance page AND by financeSummary().
export const listCashEntries = cache(_listCashEntries);

export async function deleteCashEntry(id: string, actorId?: string | null) {
  const db = await getDb();
  await db.delete(cashEntries).where(eq(cashEntries.id, id));
  await writeAudit({ actorId, action: "delete", entityType: "cash_entry", entityId: id });
}

// --- unified expense transactions (order payments + finance expenses) -------
export type ExpenseTxn = {
  id: string;
  kind: "payment" | "expense";
  date: string;
  amount: number;
  label: string;
  vendorName: string | null;
  poId: string | null;
  departments: DeptRef[];
  note: string | null;
};

async function _unifiedExpenses(): Promise<ExpenseTxn[]> {
  const db = await getDb();
  const pays = await db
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

  const orderDepts = await getItemDepartments("order", Array.from(new Set(pays.map((p) => p.orderId).filter(Boolean) as string[])));
  const payTxns: ExpenseTxn[] = pays.map((p) => {
    let depts = orderDepts.get(p.orderId) ?? [];
    if (depts.length === 0 && p.departmentName) depts = [{ id: "_", name: p.departmentName }];
    return {
      id: p.id, kind: "payment", date: p.paidOn, amount: Number(p.amount),
      label: p.poId ?? "Order payment", vendorName: p.vendorName, poId: p.poId, departments: depts, note: p.note,
    };
  });

  const exps = await listExpenses();
  const expTxns: ExpenseTxn[] = exps.map((e) => ({
    id: e.id, kind: "expense", date: e.expenseDate, amount: e.amountNum,
    label: e.description, vendorName: null, poId: null, departments: e.departments, note: e.note,
  }));

  return [...payTxns, ...expTxns].sort((a, b) => b.date.localeCompare(a.date));
}
// Deduped per request: the Finance page triggers this ~3x (summary + months +
// period view); cache() collapses them into one execution per render.
const unifiedExpenses = cache(_unifiedExpenses);

/** Split each transaction equally across its departments (preserves the total). */
function allocateByDepartment(txns: ExpenseTxn[]) {
  const m = new Map<string, number>();
  for (const t of txns) {
    const ds = t.departments.length ? t.departments : [{ id: "_", name: "Unassigned" }];
    const share = t.amount / ds.length;
    for (const d of ds) m.set(d.name, (m.get(d.name) ?? 0) + share);
  }
  return Array.from(m.entries()).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
}

function periodView(
  txns: ExpenseTxn[],
  reimb: Awaited<ReturnType<typeof listReimbursements>>,
  inPeriod: (date: string) => boolean,
  meta: Record<string, string>,
) {
  const t = txns.filter((x) => inPeriod(x.date));
  const r = reimb.filter((x) => x.receivedDate != null && inPeriod(x.receivedDate));
  return {
    ...meta,
    total: t.reduce((s, x) => s + x.amount, 0),
    byDepartment: allocateByDepartment(t),
    transactions: t,
    reimbursements: r,
    reimbursementsTotal: r.reduce((s, x) => s + x.amountNum, 0),
  };
}

// --- summary ----------------------------------------------------------------
export async function financeSummary() {
  const [funds, txns, reimb, orders] = await Promise.all([
    listCashEntries(), unifiedExpenses(), listReimbursements(), listOrders(),
  ]);

  const totalFunds = funds.reduce((s, f) => s + Number(f.amount), 0);
  const netExpenses = txns.reduce((s, t) => s + t.amount, 0);
  const reimbursementsReceived = reimb.reduce((s, r) => s + r.amountNum, 0);
  const netBalance = totalFunds - netExpenses;
  const netBalanceAfterReimbursement = netBalance + reimbursementsReceived;
  const pendingPayments = orders.reduce((s, o) => s + (o.status === "cancelled" ? 0 : o.remaining), 0);

  const byMonth = new Map<string, number>();
  for (const t of txns) byMonth.set(t.date.slice(0, 7), (byMonth.get(t.date.slice(0, 7)) ?? 0) + t.amount);
  const monthlyTrend = Array.from(byMonth.entries())
    .map(([month, value]) => ({ month, value }))
    .sort((a, b) => a.month.localeCompare(b.month))
    .slice(-12);

  return {
    totalFunds, netExpenses, reimbursementsReceived, netBalance, netBalanceAfterReimbursement,
    pendingPayments, expensesByDepartment: allocateByDepartment(txns), monthlyTrend,
    recent: txns.slice(0, 8),
  };
}

export async function availableMonths(): Promise<string[]> {
  const txns = await unifiedExpenses();
  return Array.from(new Set(txns.map((t) => t.date.slice(0, 7)))).sort((a, b) => b.localeCompare(a));
}

/** Expenses + reimbursements in a given YYYY-MM, by department. */
export async function monthlyExpenses(month: string) {
  const [txns, reimb] = await Promise.all([unifiedExpenses(), listReimbursements()]);
  return periodView(txns, reimb, (d) => d.startsWith(month), { month });
}

/** Expenses + reimbursements within a custom [start, end] date range (inclusive). */
export async function expensesInRange(start: string, end: string) {
  const lo = start <= end ? start : end;
  const hi = start <= end ? end : start;
  const [txns, reimb] = await Promise.all([unifiedExpenses(), listReimbursements()]);
  return periodView(txns, reimb, (d) => d >= lo && d <= hi, { start: lo, end: hi });
}
