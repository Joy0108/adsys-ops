"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth/session";
import {
  createPurchaseRequest,
  updatePurchaseRequestStatus,
  createOrder,
  updateOrderStatus,
  deleteOrder,
  createVendor,
  type CreateOrderInput,
  type CreateVendorInput,
} from "@/lib/domain/procurement";
import {
  addAttachment,
  listAttachments,
  deleteAttachment,
} from "@/lib/domain/attachments";

// ------------------------------------------------------------ requests
export type CreateRequestInput = {
  itemText: string;
  qty?: number | null;
  unit?: string | null;
  purpose?: string | null;
  departmentId?: string | null;
  urgency?: string;
};

export async function createRequestAction(input: CreateRequestInput) {
  const u = await getCurrentUser();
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
      requestedById: u?.id ?? null,
      urgency: input.urgency || "normal",
      status: "requested",
      source: "manual",
    },
    u?.id,
  );

  revalidatePath("/procurement");
  revalidatePath("/dashboard");
  revalidatePath("/insights");
  return { ok: true as const, request: row };
}

export async function advanceRequestAction(id: string, status: string) {
  const u = await getCurrentUser();
  const row = await updatePurchaseRequestStatus(id, status, u?.id);

  revalidatePath("/procurement");
  revalidatePath("/dashboard");
  revalidatePath("/insights");
  return { ok: true as const, request: row };
}

// ------------------------------------------------------------ orders
export async function createOrderAction(input: CreateOrderInput) {
  const u = await getCurrentUser();
  if (!input.items || input.items.length === 0) {
    return { ok: false as const, error: "Add at least one line item." };
  }
  for (const it of input.items) {
    if (!it.itemName?.trim()) {
      return { ok: false as const, error: "Every line needs an item name." };
    }
    if (!it.qty || it.qty <= 0) {
      return { ok: false as const, error: "Every line needs a quantity." };
    }
  }

  const order = await createOrder(input, u?.id);

  revalidatePath("/procurement");
  revalidatePath("/inventory");
  revalidatePath("/dashboard");
  revalidatePath("/insights");
  return { ok: true as const, order };
}

export async function updateOrderStatusAction(id: string, status: string) {
  const u = await getCurrentUser();
  const row = await updateOrderStatus(id, status, u?.id);

  revalidatePath("/procurement");
  revalidatePath("/inventory");
  revalidatePath("/dashboard");
  revalidatePath("/insights");
  return { ok: true as const, order: row };
}

export async function deleteOrderAction(id: string) {
  const u = await getCurrentUser();
  await deleteOrder(id, u?.id);

  revalidatePath("/procurement");
  revalidatePath("/inventory");
  revalidatePath("/dashboard");
  revalidatePath("/insights");
  return { ok: true as const };
}

// ------------------------------------------------------------ vendors
export async function createVendorAction(input: CreateVendorInput) {
  const u = await getCurrentUser();
  if (!input.name?.trim()) {
    return { ok: false as const, error: "Vendor name is required." };
  }

  const row = await createVendor(
    {
      name: input.name.trim(),
      contactPerson: input.contactPerson?.trim() || null,
      phone: input.phone?.trim() || null,
      email: input.email?.trim() || null,
      city: input.city?.trim() || null,
      defaultPaymentTerms: input.defaultPaymentTerms?.trim() || null,
      leadTimeDays: input.leadTimeDays ?? null,
      notes: input.notes?.trim() || null,
    },
    u?.id,
  );

  revalidatePath("/procurement");
  revalidatePath("/dashboard");
  revalidatePath("/insights");
  return { ok: true as const, vendor: row };
}

// ------------------------------------------------------------ attachments
export async function addAttachmentAction(input: {
  entityType: string;
  entityId: string;
  fileName: string;
  mimeType?: string | null;
  sizeBytes?: number | null;
  dataUrl: string;
}) {
  const u = await getCurrentUser();
  try {
    const row = await addAttachment(
      {
        entityType: input.entityType,
        entityId: input.entityId,
        fileName: input.fileName,
        mimeType: input.mimeType ?? null,
        sizeBytes: input.sizeBytes ?? null,
        dataUrl: input.dataUrl,
        uploadedById: u?.id ?? null,
      },
      u?.id,
    );
    revalidatePath("/procurement");
    return { ok: true as const, attachment: row };
  } catch (e) {
    return {
      ok: false as const,
      error: e instanceof Error ? e.message : "Could not upload file.",
    };
  }
}

export async function listAttachmentsAction(
  entityType: string,
  entityId: string,
) {
  const rows = await listAttachments(entityType, entityId);
  return { ok: true as const, attachments: rows };
}

export async function deleteAttachmentAction(id: string) {
  const u = await getCurrentUser();
  await deleteAttachment(id, u?.id);
  revalidatePath("/procurement");
  return { ok: true as const };
}
