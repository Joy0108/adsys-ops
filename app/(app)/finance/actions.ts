"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth/session";
import { addFunds, deleteCashEntry } from "@/lib/domain/finance";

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

  revalidatePath("/finance");
  revalidatePath("/dashboard");
  return { ok: true as const, entry: row };
}

export async function deleteCashEntryAction(id: string) {
  const u = await getCurrentUser();
  await deleteCashEntry(id, u?.id);

  revalidatePath("/finance");
  revalidatePath("/dashboard");
  return { ok: true as const };
}
