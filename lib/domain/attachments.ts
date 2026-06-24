import "server-only";
import { and, count, desc, eq, inArray } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { attachments } from "@/lib/db/schema";
import { writeAudit } from "./audit";

const MAX_BYTES = 8 * 1024 * 1024; // 8 MB cap for the data-url store

export type AddAttachmentInput = {
  entityType: string;
  entityId: string;
  fileName: string;
  mimeType?: string | null;
  sizeBytes?: number | null;
  dataUrl: string;
  uploadedById?: string | null;
};

export async function addAttachment(input: AddAttachmentInput, actorId?: string | null) {
  if (input.sizeBytes && input.sizeBytes > MAX_BYTES) {
    throw new Error("File too large (max 8 MB).");
  }
  const db = await getDb();
  const [full] = await db.insert(attachments).values({
    entityType: input.entityType, entityId: input.entityId, fileName: input.fileName,
    mimeType: input.mimeType ?? undefined, sizeBytes: input.sizeBytes ?? undefined,
    dataUrl: input.dataUrl, uploadedById: input.uploadedById ?? undefined,
  }).returning();
  await writeAudit({ actorId, action: "create", entityType: "attachment", entityId: full.id, after: { fileName: full.fileName } });
  const { id, fileName, mimeType, sizeBytes, createdAt } = full;
  return { id, fileName, mimeType, sizeBytes, createdAt };
}

/** List attachment metadata (no data URL) for an entity. */
export async function listAttachments(entityType: string, entityId: string) {
  const db = await getDb();
  return db
    .select({
      id: attachments.id, fileName: attachments.fileName, mimeType: attachments.mimeType,
      sizeBytes: attachments.sizeBytes, createdAt: attachments.createdAt,
    })
    .from(attachments)
    .where(and(eq(attachments.entityType, entityType), eq(attachments.entityId, entityId)))
    .orderBy(desc(attachments.createdAt));
}

/** Counts per entity id (for showing a paperclip badge in lists). */
export async function attachmentCounts(entityType: string, entityIds: string[]) {
  if (entityIds.length === 0) return new Map<string, number>();
  const db = await getDb();
  // Count server-side, scoped to the requested ids (previously this scanned
  // every attachment of the type and ignored entityIds entirely).
  const rows = await db
    .select({ entityId: attachments.entityId, c: count() })
    .from(attachments)
    .where(and(eq(attachments.entityType, entityType), inArray(attachments.entityId, entityIds)))
    .groupBy(attachments.entityId);
  const m = new Map<string, number>();
  for (const r of rows) m.set(r.entityId, Number(r.c));
  return m;
}

export async function getAttachmentData(id: string) {
  const db = await getDb();
  const [row] = await db
    .select({ fileName: attachments.fileName, mimeType: attachments.mimeType, dataUrl: attachments.dataUrl })
    .from(attachments)
    .where(eq(attachments.id, id));
  return row ?? null;
}

export async function deleteAttachment(id: string, actorId?: string | null) {
  const db = await getDb();
  await db.delete(attachments).where(eq(attachments.id, id));
  await writeAudit({ actorId, action: "delete", entityType: "attachment", entityId: id });
}
