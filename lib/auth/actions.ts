"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { USER_COOKIE } from "./session";
import { createSupabaseServer, supabaseEnabled } from "@/lib/supabase/server";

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

/** Sign out (production). Clears the Supabase session and returns to /login. */
export async function signOut() {
  if (supabaseEnabled()) {
    const supabase = await createSupabaseServer();
    await supabase.auth.signOut();
  }
  redirect("/login");
}
