import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { departments, itemDepartments } from "@/lib/db/schema";

export type DeptRef = { id: string; name: string };

/** Replace the department tags for an entity. */
export async function setItemDepartments(entityType: string, entityId: string, departmentIds: string[]) {
  const db = await getDb();
  await db.delete(itemDepartments).where(and(eq(itemDepartments.entityType, entityType), eq(itemDepartments.entityId, entityId)));
  const ids = Array.from(new Set(departmentIds.filter(Boolean)));
  if (ids.length) {
    await db.insert(itemDepartments).values(ids.map((departmentId) => ({ entityType, entityId, departmentId })));
  }
}

/** Map of entityId -> department refs, for a set of entities of one type. */
export async function getItemDepartments(entityType: string, entityIds: string[]): Promise<Map<string, DeptRef[]>> {
  const out = new Map<string, DeptRef[]>();
  if (entityIds.length === 0) return out;
  const db = await getDb();
  const rows = await db
    .select({ entityId: itemDepartments.entityId, id: departments.id, name: departments.name })
    .from(itemDepartments)
    .innerJoin(departments, eq(itemDepartments.departmentId, departments.id))
    .where(and(eq(itemDepartments.entityType, entityType), inArray(itemDepartments.entityId, entityIds)));
  for (const r of rows) {
    if (!out.has(r.entityId)) out.set(r.entityId, []);
    out.get(r.entityId)!.push({ id: r.id, name: r.name });
  }
  return out;
}

/** entityIds (of a type) that are tagged with ANY of the given departments. */
export async function entityIdsForDepartments(entityType: string, departmentIds: string[]): Promise<Set<string>> {
  const db = await getDb();
  if (departmentIds.length === 0) return new Set();
  const rows = await db
    .select({ entityId: itemDepartments.entityId })
    .from(itemDepartments)
    .where(and(eq(itemDepartments.entityType, entityType), inArray(itemDepartments.departmentId, departmentIds)));
  return new Set(rows.map((r) => r.entityId));
}
