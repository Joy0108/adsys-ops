"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth/session";
import { logWithdrawal, resolveAlert } from "@/lib/domain/inventory";

export async function logWithdrawalAction(input: {
  inventoryItemId: string;
  qtyTaken: number;
  notes?: string | null;
  reorderFlag?: boolean;
}) {
  const actor = await getCurrentUser();
  const { remaining } = await logWithdrawal(
    {
      inventoryItemId: input.inventoryItemId,
      qtyTaken: input.qtyTaken,
      notes: input.notes ?? null,
      takenById: actor?.id ?? null,
      reorderFlag: input.reorderFlag ?? false,
      source: "manual",
    },
    actor?.id ?? null,
  );

  revalidatePath("/inventory");
  revalidatePath("/dashboard");
  return { ok: true as const, remaining };
}

export async function resolveAlertAction(id: string) {
  const actor = await getCurrentUser();
  await resolveAlert(id, actor?.id ?? null);

  revalidatePath("/inventory");
  revalidatePath("/dashboard");
  return { ok: true as const };
}
