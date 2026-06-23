"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth/session";
import {
  logWithdrawal,
  resolveAlert,
  createInventoryItem,
  updateInventoryItem,
  importInventory,
  type CreateInventoryInput,
} from "@/lib/domain/inventory";

function revalidate() {
  revalidatePath("/inventory");
  revalidatePath("/dashboard");
  revalidatePath("/finance");
}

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

  revalidate();
  return { ok: true as const, remaining };
}

export async function resolveAlertAction(id: string) {
  const actor = await getCurrentUser();
  await resolveAlert(id, actor?.id ?? null);

  revalidate();
  return { ok: true as const };
}

export async function createItemAction(input: CreateInventoryInput) {
  const actor = await getCurrentUser();
  if (!input.name?.trim()) {
    return { ok: false as const, error: "Name is required." };
  }

  const row = await createInventoryItem(
    {
      name: input.name.trim(),
      sku: input.sku?.trim() || null,
      category: input.category?.trim() || null,
      departmentId: input.departmentId ?? null,
      location: input.location?.trim() || null,
      unit: input.unit?.trim() || null,
      packSize: input.packSize?.trim() || null,
      onHand: input.onHand ?? 0,
      reorderLevel: input.reorderLevel ?? null,
      expiryDate: input.expiryDate || null,
    },
    actor?.id,
  );

  revalidate();
  return { ok: true as const, item: row };
}

export async function updateItemAction(
  id: string,
  patch: Partial<CreateInventoryInput>,
) {
  const actor = await getCurrentUser();
  if (patch.name !== undefined && !patch.name.trim()) {
    return { ok: false as const, error: "Name is required." };
  }

  const row = await updateInventoryItem(id, patch, actor?.id);

  revalidate();
  return { ok: true as const, item: row };
}

export async function importInventoryAction(rows: Record<string, string>[]) {
  const actor = await getCurrentUser();
  const res = await importInventory(rows, actor?.id);
  revalidate();
  return res;
}
