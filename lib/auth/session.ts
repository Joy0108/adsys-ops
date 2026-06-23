import "server-only";
import { cookies } from "next/headers";
import { asc, eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { departments, users } from "@/lib/db/schema";
import type { Role } from "./rbac";

export const USER_COOKIE = "adsys_uid";

export type CurrentUser = {
  id: string;
  name: string;
  email: string | null;
  role: Role;
  departmentId: string | null;
  departmentName: string | null;
  avatarUrl: string | null;
  canApprove: boolean;
};

const AUTH_MODE = (process.env.AUTH_MODE as "dev" | "supabase") ?? "dev";

/**
 * Resolve the acting user.
 * - dev: cookie-selected user (defaults to the admin) — lets you test every role.
 * - supabase: TODO Phase 1 — map the Supabase session email to a users row.
 */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  const db = await getDb();
  const rows = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
      departmentId: users.departmentId,
      departmentName: departments.name,
      avatarUrl: users.avatarUrl,
      canApprove: users.canApprove,
    })
    .from(users)
    .leftJoin(departments, eq(users.departmentId, departments.id))
    .orderBy(asc(users.name));

  if (rows.length === 0) return null;

  if (AUTH_MODE === "dev") {
    const store = await cookies();
    const uid = store.get(USER_COOKIE)?.value;
    const picked = (uid && rows.find((r) => r.id === uid)) ||
      rows.find((r) => r.role === "admin") ||
      rows[0];
    return picked as CurrentUser;
  }

  // supabase mode placeholder — falls back to admin until wired
  return (rows.find((r) => r.role === "admin") ?? rows[0]) as CurrentUser;
}

/** All users — used by the dev switcher and assignee pickers. */
export async function listUsers(): Promise<CurrentUser[]> {
  const db = await getDb();
  const rows = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
      departmentId: users.departmentId,
      departmentName: departments.name,
      avatarUrl: users.avatarUrl,
      canApprove: users.canApprove,
    })
    .from(users)
    .leftJoin(departments, eq(users.departmentId, departments.id))
    .orderBy(asc(users.name));
  return rows as CurrentUser[];
}
