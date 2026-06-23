import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { asc, eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { departments, users } from "@/lib/db/schema";
import { createSupabaseServer, supabaseEnabled } from "@/lib/supabase/server";
import { isAllowedEmail } from "./config";
import { ensureUserForEmail } from "./provision";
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
  active: boolean;
};

const AUTH_MODE = (process.env.AUTH_MODE as "dev" | "supabase") ?? "dev";

async function userRows(): Promise<CurrentUser[]> {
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
      active: users.active,
    })
    .from(users)
    .leftJoin(departments, eq(users.departmentId, departments.id))
    .orderBy(asc(users.name));
  return rows as CurrentUser[];
}

/**
 * Resolve the acting user.
 * - supabase: the signed-in Supabase user (matched to a users row by email,
 *   restricted to the allowed email domain).
 * - dev: cookie-selected user (defaults to admin) — lets you test every role.
 */
async function _getCurrentUser(): Promise<CurrentUser | null> {
  if (AUTH_MODE === "supabase" && supabaseEnabled()) {
    const supabase = await createSupabaseServer();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    const email = user?.email ?? null;
    if (!email || !isAllowedEmail(email)) return null;

    const rows = await userRows();
    const match = rows.find((r) => (r.email ?? "").toLowerCase() === email.toLowerCase());
    if (match) return match;

    // first login for this email — provision then re-read with the department join
    const meta = user?.user_metadata ?? {};
    await ensureUserForEmail(email, (meta.full_name as string) ?? (meta.name as string) ?? null);
    const fresh = await userRows();
    return fresh.find((r) => (r.email ?? "").toLowerCase() === email.toLowerCase()) ?? null;
  }

  // dev mode
  const rows = await userRows();
  if (rows.length === 0) return null;
  const store = await cookies();
  const uid = store.get(USER_COOKIE)?.value;
  const picked =
    (uid && rows.find((r) => r.id === uid)) ||
    rows.find((r) => r.role === "admin") ||
    rows[0];
  return picked as CurrentUser;
}

// Deduped per request — getCurrentUser is called by the middleware-adjacent
// layout and every page; cache() collapses those into a single DB+auth lookup.
export const getCurrentUser = cache(_getCurrentUser);

/** All users — used by the dev switcher and assignee/team pickers. */
export async function listUsers(): Promise<CurrentUser[]> {
  return userRows();
}

export function authMode() {
  return AUTH_MODE;
}
