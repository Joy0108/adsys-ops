import "server-only";
import { cache } from "react";
import { desc, eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { expenses } from "@/lib/db/schema";
import { writeAudit } from "./audit";
import { getItemDepartments, setItemDepartments } from "./item-departments";

export type CreateExpenseInput = {
  description: string;
  amount: number;
  expenseDate: string;
  note?: string | null;
  departmentIds?: string[];
};

async function _listExpenses() {
  const db = await getDb();
  const rows = await db.select().from(expenses).orderBy(desc(expenses.expenseDate));
  const depts = await getItemDepartments("expense", rows.map((r) => r.id));
  return rows.map((r) => ({ ...r, amountNum: Number(r.amount), departments: depts.get(r.id) ?? [] }));
}
// Deduped per request: the Finance page calls this directly and again inside
// each unifiedExpenses() run.
export const listExpenses = cache(_listExpenses);

export async function createExpense(input: CreateExpenseInput, actorId?: string | null) {
  const db = await getDb();
  const [row] = await db.insert(expenses).values({
    description: input.description, amount: String(input.amount.toFixed(2)),
    expenseDate: input.expenseDate, note: input.note ?? undefined, createdById: actorId ?? undefined,
  }).returning();
  if (input.departmentIds?.length) await setItemDepartments("expense", row.id, input.departmentIds);
  await writeAudit({ actorId, action: "create", entityType: "expense", entityId: row.id, after: { description: row.description, amount: row.amount } });
  return row;
}

export async function updateExpense(id: string, patch: Partial<CreateExpenseInput>, actorId?: string | null) {
  const db = await getDb();
  const [before] = await db.select().from(expenses).where(eq(expenses.id, id));
  const [row] = await db.update(expenses).set({
    ...(patch.description !== undefined ? { description: patch.description } : {}),
    ...(patch.amount !== undefined ? { amount: String(patch.amount.toFixed(2)) } : {}),
    ...(patch.expenseDate !== undefined ? { expenseDate: patch.expenseDate } : {}),
    ...(patch.note !== undefined ? { note: patch.note ?? null } : {}),
  }).where(eq(expenses.id, id)).returning();
  if (patch.departmentIds) await setItemDepartments("expense", id, patch.departmentIds);
  await writeAudit({ actorId, action: "update", entityType: "expense", entityId: id, before, after: row });
  return row;
}

export async function deleteExpense(id: string, actorId?: string | null) {
  const db = await getDb();
  await setItemDepartments("expense", id, []);
  await db.delete(expenses).where(eq(expenses.id, id));
  await writeAudit({ actorId, action: "delete", entityType: "expense", entityId: id });
}
