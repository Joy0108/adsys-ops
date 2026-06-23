import "server-only";
import { asc, eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { departments, users } from "@/lib/db/schema";
import { writeAudit } from "./audit";

export async function listTeam() {
  const db = await getDb();
  return db
    .select({
      id: users.id, name: users.name, email: users.email, role: users.role,
      departmentId: users.departmentId, departmentName: departments.name,
      canApprove: users.canApprove, active: users.active,
    })
    .from(users)
    .leftJoin(departments, eq(users.departmentId, departments.id))
    .orderBy(asc(users.name));
}

/** Grant/revoke order-approval access (admin manages this in Settings). */
export async function setCanApprove(userId: string, canApprove: boolean, actorId?: string | null) {
  const db = await getDb();
  await db.update(users).set({ canApprove }).where(eq(users.id, userId));
  await writeAudit({ actorId, action: "update", entityType: "user", entityId: userId, after: { canApprove } });
}

export async function listApprovers() {
  const db = await getDb();
  return db.select({ id: users.id, name: users.name, email: users.email })
    .from(users)
    .where(eq(users.canApprove, true))
    .orderBy(asc(users.name));
}
