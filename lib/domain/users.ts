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

export async function setUserRole(userId: string, role: string, actorId?: string | null) {
  const db = await getDb();
  await db.update(users).set({ role: role as any }).where(eq(users.id, userId));
  await writeAudit({ actorId, action: "update", entityType: "user", entityId: userId, after: { role } });
}

export async function setUserDepartment(userId: string, departmentId: string | null, actorId?: string | null) {
  const db = await getDb();
  await db.update(users).set({ departmentId: departmentId ?? null }).where(eq(users.id, userId));
  await writeAudit({ actorId, action: "update", entityType: "user", entityId: userId, after: { departmentId } });
}

export async function setUserActive(userId: string, active: boolean, actorId?: string | null) {
  const db = await getDb();
  await db.update(users).set({ active }).where(eq(users.id, userId));
  await writeAudit({ actorId, action: "update", entityType: "user", entityId: userId, after: { active } });
}

/** Pre-register a teammate by email so they get the right role on first sign-in. */
export async function addTeammate(
  input: { email: string; name?: string | null; role?: string; departmentId?: string | null; canApprove?: boolean },
  actorId?: string | null,
) {
  const db = await getDb();
  const email = input.email.trim().toLowerCase();
  const existing = await db.select().from(users).where(eq(users.email, email));
  if (existing.length) {
    await db.update(users).set({
      role: (input.role as any) ?? existing[0].role,
      departmentId: input.departmentId ?? existing[0].departmentId,
      ...(input.canApprove !== undefined ? { canApprove: input.canApprove } : {}),
    }).where(eq(users.id, existing[0].id));
    await writeAudit({ actorId, action: "update", entityType: "user", entityId: existing[0].id, after: { email, role: input.role } });
    return existing[0];
  }
  const [row] = await db.insert(users).values({
    name: input.name?.trim() || email.split("@")[0],
    email,
    role: (input.role as any) ?? "member",
    departmentId: input.departmentId ?? undefined,
    canApprove: input.canApprove ?? false,
    active: true,
  }).returning();
  await writeAudit({ actorId, action: "create", entityType: "user", entityId: row.id, after: row });
  return row;
}
