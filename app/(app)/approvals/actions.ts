"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth/session";
import { decideOrderApproval } from "@/lib/domain/procurement";

export async function decideAction(
  orderId: string,
  decision: "approved" | "rejected",
) {
  const u = await getCurrentUser();
  if (!u?.canApprove) {
    return { ok: false as const, error: "You don't have approval access." };
  }
  if (decision !== "approved" && decision !== "rejected") {
    return { ok: false as const, error: "Invalid decision." };
  }

  try {
    const order = await decideOrderApproval(orderId, decision, u.id);
    revalidatePath("/approvals");
    revalidatePath("/procurement");
    revalidatePath("/dashboard");
    revalidatePath("/activity");
    return { ok: true as const, order };
  } catch (e) {
    return {
      ok: false as const,
      error: e instanceof Error ? e.message : "Could not record decision.",
    };
  }
}
