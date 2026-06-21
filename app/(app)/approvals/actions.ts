"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth/session";
import { decideApproval } from "@/lib/domain/approvals";

/**
 * Approve or reject an approval request. Records the deciding actor, then
 * revalidates the routes whose data depends on approval state.
 */
export async function decideAction(
  id: string,
  decision: "approved" | "rejected",
) {
  const u = await getCurrentUser();
  const row = await decideApproval(id, decision, undefined, u?.id);
  revalidatePath("/approvals");
  revalidatePath("/dashboard");
  return { ok: true as const, row };
}
