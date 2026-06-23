"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth/session";
import { addFunds, deleteCashEntry } from "@/lib/domain/finance";
import { createExpense, deleteExpense } from "@/lib/domain/expenses";

function revalidateAll() {
  revalidatePath("/finance");
  revalidatePath("/dashboard");
  revalidatePath("/projects");
  revalidatePath("/grants");
}

// --- funds ------------------------------------------------------------------
export type AddFundsInput = {
  amount: number;
  entryDate: string;
  note?: string | null;
};

export async function addFundsAction(input: AddFundsInput) {
  const u = await getCurrentUser();

  const amount = Number(input.amount);
  if (!Number.isFinite(amount) || amount <= 0) {
    return { ok: false as const, error: "Enter an amount greater than zero." };
  }
  if (!input.entryDate?.trim()) {
    return { ok: false as const, error: "A date is required." };
  }

  const row = await addFunds(
    {
      amount,
      entryDate: input.entryDate,
      note: input.note?.trim() || null,
      kind: "funds",
    },
    u?.id,
  );

  revalidateAll();
  return { ok: true as const, entry: row };
}

export async function deleteCashEntryAction(id: string) {
  const u = await getCurrentUser();
  await deleteCashEntry(id, u?.id);

  revalidateAll();
  return { ok: true as const };
}

// --- expenses ---------------------------------------------------------------
export type AddExpenseInput = {
  description: string;
  amount: number;
  expenseDate: string;
  departmentIds: string[];
  note?: string | null;
};

export async function addExpenseAction(input: AddExpenseInput) {
  const u = await getCurrentUser();

  const description = input.description?.trim();
  if (!description) {
    return { ok: false as const, error: "A description is required." };
  }
  const amount = Number(input.amount);
  if (!Number.isFinite(amount) || amount <= 0) {
    return { ok: false as const, error: "Enter an amount greater than zero." };
  }
  if (!input.expenseDate?.trim()) {
    return { ok: false as const, error: "A date is required." };
  }

  const row = await createExpense(
    {
      description,
      amount,
      expenseDate: input.expenseDate,
      note: input.note?.trim() || null,
      departmentIds: input.departmentIds ?? [],
    },
    u?.id,
  );

  revalidateAll();
  return { ok: true as const, expense: row };
}

export async function deleteExpenseAction(id: string) {
  const u = await getCurrentUser();
  await deleteExpense(id, u?.id);

  revalidateAll();
  return { ok: true as const };
}
