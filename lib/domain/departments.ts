import "server-only";
import { asc, eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { departments } from "@/lib/db/schema";
import { writeAudit } from "./audit";

export async function listDepartmentsFull() {
  const db = await getDb();
  return db.select().from(departments).orderBy(asc(departments.name));
}

export async function createDepartment(input: { name: string; color?: string | null }, actorId?: string | null) {
  const db = await getDb();
  const [row] = await db.insert(departments).values({ name: input.name, color: input.color ?? undefined }).returning();
  await writeAudit({ actorId, action: "create", entityType: "department", entityId: row.id, after: row });
  return row;
}

export async function updateDepartment(id: string, patch: { name?: string; color?: string | null }, actorId?: string | null) {
  const db = await getDb();
  const [before] = await db.select().from(departments).where(eq(departments.id, id));
  const [row] = await db
    .update(departments)
    .set({
      ...(patch.name !== undefined ? { name: patch.name } : {}),
      ...(patch.color !== undefined ? { color: patch.color ?? null } : {}),
    })
    .where(eq(departments.id, id))
    .returning();
  await writeAudit({ actorId, action: "update", entityType: "department", entityId: id, before, after: row });
  return row;
}

export async function deleteDepartment(id: string, actorId?: string | null) {
  const db = await getDb();
  await db.delete(departments).where(eq(departments.id, id));
  await writeAudit({ actorId, action: "delete", entityType: "department", entityId: id });
}
