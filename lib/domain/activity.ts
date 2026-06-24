import "server-only";
import { count, desc, eq, gte } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { auditLog, users } from "@/lib/db/schema";

const ENTITY_LABEL: Record<string, string> = {
  work_item: "task",
  purchase_request: "purchase request",
  purchase_order: "order",
  order_payment: "payment",
  inventory_item: "inventory item",
  inventory_alert: "inventory alert",
  vendor: "vendor",
  department: "department",
  cash_entry: "funds entry",
  attachment: "attachment",
  notification_recipient: "notification recipient",
};

const ACTION_VERB: Record<string, string> = {
  create: "created", update: "updated", delete: "deleted", status: "changed status of",
  withdraw: "logged a withdrawal on", receive: "received stock for", reverse: "reversed stock for",
  resolve: "resolved", approved: "approved", rejected: "rejected", confirm: "confirmed", undo: "undid",
};

function labelFor(row: any): string {
  const a = (row.after ?? {}) as any;
  const b = (row.before ?? {}) as any;
  const src = a && Object.keys(a).length ? a : b;
  return (
    src?.title || src?.itemText || src?.name || src?.poId || src?.zohoPoId ||
    src?.entityLabel || (ENTITY_LABEL[row.entityType] ?? row.entityType)
  );
}

export type ActivityRow = {
  id: string;
  actorName: string | null;
  actorText: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  label: string;
  summary: string;
  at: Date;
};

export async function listActivity(limit = 100): Promise<ActivityRow[]> {
  const db = await getDb();
  const rows = await db
    .select({
      id: auditLog.id, action: auditLog.action, entityType: auditLog.entityType,
      entityId: auditLog.entityId, before: auditLog.before, after: auditLog.after,
      at: auditLog.at, actorText: auditLog.actorText, actorName: users.name,
    })
    .from(auditLog)
    .leftJoin(users, eq(auditLog.actorId, users.id))
    .orderBy(desc(auditLog.at))
    .limit(limit);

  return rows.map((r) => {
    const who = r.actorName ?? r.actorText ?? "Someone";
    const verb = ACTION_VERB[r.action] ?? r.action;
    const entityLabel = ENTITY_LABEL[r.entityType] ?? r.entityType;
    const label = labelFor(r);
    return {
      id: r.id, actorName: r.actorName, actorText: r.actorText, action: r.action,
      entityType: r.entityType, entityId: r.entityId, label, at: r.at,
      summary: `${who} ${verb} ${entityLabel}${label && label !== entityLabel ? ` "${label}"` : ""}`,
    };
  });
}

export async function activityStats() {
  const db = await getDb();
  const dayAgo = new Date(Date.now() - 86_400_000);
  // Count in SQL instead of loading the whole (ever-growing) audit log into JS.
  const [totalRes, recentRes] = await Promise.all([
    db.select({ c: count() }).from(auditLog),
    db.select({ c: count() }).from(auditLog).where(gte(auditLog.at, dayAgo)),
  ]);
  return { total: Number(totalRes[0]?.c ?? 0), last24h: Number(recentRes[0]?.c ?? 0) };
}
