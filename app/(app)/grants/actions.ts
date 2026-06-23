"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth/session";
import { createGrant, deleteGrant, type CreateGrantInput } from "@/lib/domain/grants";
import {
  addProvider,
  removeProvider,
  createReimbursement,
  deleteReimbursement,
  type CreateReimbursementInput,
} from "@/lib/domain/reimbursements";

function revalidateAll() {
  revalidatePath("/grants");
  revalidatePath("/finance");
  revalidatePath("/dashboard");
}

// ------------------------------------------------------------------ grants
export async function createGrantAction(input: CreateGrantInput) {
  const u = await getCurrentUser();

  const name = input.name?.trim();
  if (!name) return { ok: false as const, error: "A grant name is required." };

  const value = Number(input.value);
  if (!Number.isFinite(value) || value <= 0) {
    return { ok: false as const, error: "Enter a value greater than zero." };
  }

  const row = await createGrant(
    {
      name,
      provider: input.provider?.trim() || null,
      value,
      receivedDate: input.receivedDate || null,
      reflectInBalance: !!input.reflectInBalance,
      note: input.note?.trim() || null,
    },
    u?.id,
  );

  revalidateAll();
  return { ok: true as const, grant: row };
}

export async function deleteGrantAction(id: string) {
  const u = await getCurrentUser();
  await deleteGrant(id, u?.id);
  revalidateAll();
  return { ok: true as const };
}

// --------------------------------------------------------------- providers
export async function addProviderAction(name: string, notes?: string | null) {
  const u = await getCurrentUser();

  const trimmed = name?.trim();
  if (!trimmed) return { ok: false as const, error: "A provider name is required." };

  const row = await addProvider(trimmed, notes?.trim() || null, u?.id);
  revalidateAll();
  return { ok: true as const, provider: row };
}

export async function removeProviderAction(id: string) {
  const u = await getCurrentUser();
  await removeProvider(id, u?.id);
  revalidateAll();
  return { ok: true as const };
}

// ----------------------------------------------------------- reimbursements
export async function createReimbursementAction(input: CreateReimbursementInput) {
  const u = await getCurrentUser();

  if (!input.providerId) {
    return { ok: false as const, error: "Select a provider." };
  }
  if (input.sourceType !== "order_payment" && input.sourceType !== "expense") {
    return { ok: false as const, error: "Select a transaction." };
  }

  const amount = Number(input.amount);
  if (!Number.isFinite(amount) || amount <= 0) {
    return { ok: false as const, error: "Enter an amount greater than zero." };
  }

  const row = await createReimbursement(
    {
      providerId: input.providerId,
      sourceType: input.sourceType,
      sourceId: input.sourceId || null,
      sourceLabel: input.sourceLabel?.trim() || null,
      amount,
      receivedDate: input.receivedDate || null,
      note: input.note?.trim() || null,
    },
    u?.id,
  );

  revalidateAll();
  return { ok: true as const, reimbursement: row };
}

export async function deleteReimbursementAction(id: string) {
  const u = await getCurrentUser();
  await deleteReimbursement(id, u?.id);
  revalidateAll();
  return { ok: true as const };
}
