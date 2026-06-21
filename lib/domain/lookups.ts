import "server-only";
import { asc, eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { departments, itemsMaster, users, vendors } from "@/lib/db/schema";

export async function listDepartments() {
  const db = await getDb();
  return db.select().from(departments).orderBy(asc(departments.name));
}

export async function listUserOptions() {
  const db = await getDb();
  return db
    .select({ id: users.id, name: users.name, role: users.role })
    .from(users)
    .orderBy(asc(users.name));
}

export async function listVendorOptions() {
  const db = await getDb();
  return db
    .select({ id: vendors.id, name: vendors.name, leadTimeDays: vendors.leadTimeDays })
    .from(vendors)
    .orderBy(asc(vendors.name));
}

export async function listItemOptions() {
  const db = await getDb();
  return db
    .select({ id: itemsMaster.id, sku: itemsMaster.sku, name: itemsMaster.name, unit: itemsMaster.unit })
    .from(itemsMaster)
    .orderBy(asc(itemsMaster.name));
}

/** Resolve a free-text department name to an id (best-effort, case-insensitive). */
export async function resolveDepartmentId(name?: string | null): Promise<string | null> {
  if (!name) return null;
  const all = await listDepartments();
  const hit = all.find((d) => d.name.toLowerCase() === name.toLowerCase());
  return hit?.id ?? null;
}
