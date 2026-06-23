"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth/session";
import {
  createPurchaseRequest,
  updatePurchaseRequestStatus,
  createOrder,
  updateOrder,
  updateOrderStatus,
  deleteOrder,
  addOrderPayment,
  deleteOrderPayment,
  listOrderPayments,
  clearOrderPayments,
  updateOrderPayment,
  importOrders,
  type CreateOrderInput,
} from "@/lib/domain/procurement";
import {
  addAttachment,
  listAttachments,
  deleteAttachment,
} from "@/lib/domain/attachments";

/** Routes touched by any order/payment mutation. */
function revalidateOrderRoutes() {
  revalidatePath("/procurement");
  revalidatePath("/inventory");
  revalidatePath("/dashboard");
  revalidatePath("/finance");
  revalidatePath("/vendors");
  revalidatePath("/insights");
}

// ------------------------------------------------------------ CSV import
export async function importOrdersAction(rows: Record<string, string>[]) {
  const u = await getCurrentUser();
  const res = await importOrders(rows, u?.id);
  revalidateOrderRoutes();
  return res;
}

// ------------------------------------------------------------ requests
export type CreateRequestInput = {
  itemText: string;
  qty?: number | null;
  unit?: string | null;
  purpose?: string | null;
  departmentIds?: string[];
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
      departmentIds: input.departmentIds ?? [],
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
function validateOrderInput(input: Pick<CreateOrderInput, "items">) {
  if (!input.items || input.items.length === 0) {
    return "Add at least one line item.";
  }
  for (const it of input.items) {
    if (!it.itemName?.trim()) return "Every line needs an item name.";
    if (!it.qty || it.qty <= 0) return "Every line needs a quantity.";
  }
  return null;
}

export async function createOrderAction(input: CreateOrderInput) {
  const u = await getCurrentUser();
  const err = validateOrderInput(input);
  if (err) return { ok: false as const, error: err };

  const order = await createOrder(input, u?.id);

  revalidateOrderRoutes();
  return { ok: true as const, order };
}

export async function updateOrderAction(
  id: string,
  input: Partial<CreateOrderInput>,
) {
  const u = await getCurrentUser();
  // Only validate line items when they are being replaced.
  if (input.items) {
    const err = validateOrderInput({ items: input.items });
    if (err) return { ok: false as const, error: err };
  }

  try {
    const order = await updateOrder(id, input, u?.id);
    revalidateOrderRoutes();
    return { ok: true as const, order };
  } catch (e) {
    return {
      ok: false as const,
      error: e instanceof Error ? e.message : "Could not update order.",
    };
  }
}

export async function updateOrderStatusAction(id: string, status: string) {
  const u = await getCurrentUser();
  try {
    const row = await updateOrderStatus(id, status, u?.id);
    revalidateOrderRoutes();
    return { ok: true as const, order: row };
  } catch (e) {
    // NotApprovedError (and any other domain error) surfaces here: a draft
    // can't move to ordered/delivered until it has been approved.
    return {
      ok: false as const,
      error: e instanceof Error ? e.message : "Could not update order status.",
    };
  }
}

export async function deleteOrderAction(id: string) {
  const u = await getCurrentUser();
  await deleteOrder(id, u?.id);

  revalidateOrderRoutes();
  return { ok: true as const };
}

// ------------------------------------------------------------ payments
export async function addOrderPaymentAction(input: {
  orderId: string;
  paidOn: string;
  amount: number;
  note?: string | null;
}) {
  const u = await getCurrentUser();
  if (!input.paidOn) {
    return { ok: false as const, error: "Pick a payment date." };
  }
  if (!(input.amount > 0) || Number.isNaN(input.amount)) {
    return { ok: false as const, error: "Payment amount must be positive." };
  }
  try {
    const payment = await addOrderPayment(
      {
        orderId: input.orderId,
        paidOn: input.paidOn,
        amount: input.amount,
        note: input.note?.trim() || null,
      },
      u?.id,
    );
    revalidateOrderRoutes();
    return { ok: true as const, payment };
  } catch (e) {
    return {
      ok: false as const,
      error: e instanceof Error ? e.message : "Could not record payment.",
    };
  }
}

export async function deleteOrderPaymentAction(id: string) {
  const u = await getCurrentUser();
  await deleteOrderPayment(id, u?.id);
  revalidateOrderRoutes();
  return { ok: true as const };
}

// Reset to null: wipe all payments on an order so they can be re-entered.
export async function clearOrderPaymentsAction(orderId: string) {
  const u = await getCurrentUser();
  const res = await clearOrderPayments(orderId, u?.id);
  revalidateOrderRoutes();
  return { ok: true as const, ...res };
}

// Edit an existing installment (e.g. correct the last transaction).
export async function updateOrderPaymentAction(
  id: string,
  patch: { amount?: number; paidOn?: string; note?: string | null },
) {
  const u = await getCurrentUser();
  if (patch.amount !== undefined && (!(patch.amount > 0) || Number.isNaN(patch.amount))) {
    return { ok: false as const, error: "Payment amount must be positive." };
  }
  if (patch.paidOn !== undefined && !patch.paidOn) {
    return { ok: false as const, error: "Pick a payment date." };
  }
  try {
    const payment = await updateOrderPayment(id, patch, u?.id);
    revalidateOrderRoutes();
    return { ok: true as const, payment };
  } catch (e) {
    return { ok: false as const, error: e instanceof Error ? e.message : "Could not update payment." };
  }
}

export async function listOrderPaymentsAction(orderId: string) {
  const rows = await listOrderPayments(orderId);
  return { ok: true as const, payments: rows };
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
