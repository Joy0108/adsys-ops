import "server-only";
import { eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { users } from "@/lib/db/schema";

/**
 * Find the user row for a (verified) email, creating one on first login.
 * The OWNER_EMAIL becomes the bootstrap admin; everyone else starts as a member
 * and is assigned a role by the admin in Settings → Team.
 */
export async function ensureUserForEmail(email: string, name?: string | null) {
  const db = await getDb();
  const lower = email.trim().toLowerCase();
  const existing = await db.select().from(users).where(eq(users.email, lower));
  if (existing.length) return existing[0];

  const owner = (process.env.OWNER_EMAIL ?? "").trim().toLowerCase();
  const isOwner = !!owner && lower === owner;
  const [row] = await db
    .insert(users)
    .values({
      name: name?.trim() || lower.split("@")[0],
      email: lower,
      role: (isOwner ? "admin" : "member") as any,
      active: true,
      canApprove: isOwner,
    })
    .returning();
  return row;
}
