import "server-only";
import { desc, eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { approvals, users } from "@/lib/db/schema";
import { writeAudit } from "./audit";

export async function listApprovals(filters?: { status?: string }) {
  const db = await getDb();
  const rows = await db
    .select({
      id: approvals.id,
      entityType: approvals.entityType,
      entityLabel: approvals.entityLabel,
      status: approvals.status,
      slaDue: approvals.slaDue,
      decidedAt: approvals.decidedAt,
      note: approvals.note,
      source: approvals.source,
      createdAt: approvals.createdAt,
      approverName: users.name,
    })
    .from(approvals)
    .leftJoin(users, eq(approvals.approverId, users.id))
    .where(filters?.status ? eq(approvals.status, filters.status as any) : undefined)
    .orderBy(desc(approvals.createdAt));

  const now = Date.now();
  return rows.map((r) => {
    const due = r.slaDue ? new Date(r.slaDue).getTime() : null;
    const breached = due != null && due < now && r.status === "pending";
    const hoursLeft = due != null ? Math.round((due - now) / 3_600_000) : null;
    return { ...r, breached, hoursLeft };
  });
}

export async function decideApproval(id: string, decision: "approved" | "rejected", note?: string, actorId?: string | null) {
  const db = await getDb();
  const [before] = await db.select().from(approvals).where(eq(approvals.id, id));
  const [row] = await db
    .update(approvals)
    .set({ status: decision, decidedAt: new Date(), note: note ?? before?.note ?? null })
    .where(eq(approvals.id, id))
    .returning();
  await writeAudit({ actorId, action: decision, entityType: "approval", entityId: id, before, after: row });
  return row;
}

export async function approvalStats() {
  const all = await listApprovals();
  const pending = all.filter((a) => a.status === "pending").length;
  const escalated = all.filter((a) => a.status === "escalated" || a.breached).length;
  const approved = all.filter((a) => a.status === "approved").length;
  return { pending, escalated, approved, total: all.length };
}
