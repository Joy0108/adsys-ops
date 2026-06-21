import "server-only";
import { getDb } from "@/lib/db";
import { auditLog } from "@/lib/db/schema";

export async function writeAudit(input: {
  actorId?: string | null;
  actorText?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  before?: unknown;
  after?: unknown;
}) {
  const db = await getDb();
  await db.insert(auditLog).values({
    actorId: input.actorId ?? undefined,
    actorText: input.actorText ?? undefined,
    action: input.action,
    entityType: input.entityType,
    entityId: input.entityId ?? undefined,
    before: (input.before as any) ?? undefined,
    after: (input.after as any) ?? undefined,
  });
}
