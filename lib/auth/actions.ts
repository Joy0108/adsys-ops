"use server";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { USER_COOKIE } from "./session";

/** Dev-mode: switch the acting user (to test roles/permissions). */
export async function switchUser(userId: string) {
  const store = await cookies();
  store.set(USER_COOKIE, userId, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
  });
  revalidatePath("/", "layout");
}
