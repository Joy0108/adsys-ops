"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth/session";
import {
  createVendor,
  updateVendor,
  importVendors,
  type CreateVendorInput,
} from "@/lib/domain/vendors";
import {
  addAttachment,
  listAttachments,
  deleteAttachment,
} from "@/lib/domain/attachments";

function touch() {
  revalidatePath("/vendors");
  revalidatePath("/procurement");
  revalidatePath("/dashboard");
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
      status: input.status?.trim() || "active",
      rating: input.rating ?? null,
      contactPerson: input.contactPerson?.trim() || null,
      phone: input.phone?.trim() || null,
      email: input.email?.trim() || null,
      city: input.city?.trim() || null,
      defaultPaymentTerms: input.defaultPaymentTerms?.trim() || null,
      leadTimeDays: input.leadTimeDays ?? null,
      onboardedOn: input.onboardedOn?.trim() || null,
      certifications: input.certifications?.trim() || null,
      notes: input.notes?.trim() || null,
    },
    u?.id,
  );

  touch();
  return { ok: true as const, vendor: row };
}

export async function updateVendorAction(
  id: string,
  patch: Partial<CreateVendorInput>,
) {
  const u = await getCurrentUser();
  if (!id) return { ok: false as const, error: "Missing vendor id." };
  if (patch.name !== undefined && !patch.name?.trim()) {
    return { ok: false as const, error: "Vendor name is required." };
  }

  const clean: Partial<CreateVendorInput> = {};
  if (patch.name !== undefined) clean.name = patch.name.trim();
  if (patch.status !== undefined) clean.status = patch.status || "active";
  if (patch.rating !== undefined) clean.rating = patch.rating ?? null;
  if (patch.contactPerson !== undefined)
    clean.contactPerson = patch.contactPerson?.trim() || null;
  if (patch.phone !== undefined) clean.phone = patch.phone?.trim() || null;
  if (patch.email !== undefined) clean.email = patch.email?.trim() || null;
  if (patch.city !== undefined) clean.city = patch.city?.trim() || null;
  if (patch.defaultPaymentTerms !== undefined)
    clean.defaultPaymentTerms = patch.defaultPaymentTerms?.trim() || null;
  if (patch.leadTimeDays !== undefined)
    clean.leadTimeDays = patch.leadTimeDays ?? null;
  if (patch.onboardedOn !== undefined)
    clean.onboardedOn = patch.onboardedOn?.trim() || null;
  if (patch.certifications !== undefined)
    clean.certifications = patch.certifications?.trim() || null;
  if (patch.notes !== undefined) clean.notes = patch.notes?.trim() || null;

  const row = await updateVendor(id, clean, u?.id);

  touch();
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
    revalidatePath("/vendors");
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
  revalidatePath("/vendors");
  return { ok: true as const };
}

// ------------------------------------------------------------ CSV import
export async function importVendorsAction(rows: Record<string, string>[]) {
  const u = await getCurrentUser();
  const res = await importVendors(rows, u?.id);
  touch();
  return res;
}
