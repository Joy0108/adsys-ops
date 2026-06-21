"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth/session";
import {
  createPurchaseRequest,
  updatePurchaseRequestStatus,
} from "@/lib/domain/procurement";

export type CreateRequestInput = {
  itemText: string;
  qty?: number | null;
  unit?: string | null;
  purpose?: string | null;
  departmentId?: string | null;
  urgency?: string;
};

export async function createRequestAction(input: CreateRequestInput) {
  const actor = await getCurrentUser();
  if (!input.itemText?.trim()) {
    return { ok: false as const, error: "Item is required." };
  }

  const row = await createPurchaseRequest(
    {
      itemText: input.itemText.trim(),
      qty: input.qty ?? null,
      unit: input.unit?.trim() || null,
      purpose: input.purpose?.trim() || null,
      departmentId: input.departmentId || null,
      requestedById: actor?.id ?? null,
      urgency: input.urgency || "normal",
      status: "requested",
      source: "manual",
    },
    actor?.id,
  );

  revalidatePath("/procurement");
  revalidatePath("/dashboard");
  return { ok: true as const, request: row };
}

export async function advanceRequestAction(id: string, status: string) {
  const actor = await getCurrentUser();
  const row = await updatePurchaseRequestStatus(id, status, actor?.id);

  revalidatePath("/procurement");
  revalidatePath("/dashboard");
  revalidatePath("/approvals");
  return { ok: true as const, request: row };
}
