import { NextResponse } from "next/server";
import { createSupabaseServer } from "@/lib/supabase/server";
import { isAllowedEmail } from "@/lib/auth/config";
import { ensureUserForEmail } from "@/lib/auth/provision";

export const runtime = "nodejs";

// OAuth / email-confirmation callback. Exchanges the code for a session, enforces
// the allowed email domain, provisions the user row, then lands on the dashboard.
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");

  if (code) {
    const supabase = await createSupabaseServer();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      console.error("[auth/callback] exchange failed:", error.status, error.message);
    }
    if (!error) {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      const email = user?.email ?? null;
      if (!email || !isAllowedEmail(email)) {
        await supabase.auth.signOut();
        return NextResponse.redirect(`${origin}/login?error=domain`);
      }
      const meta = user?.user_metadata ?? {};
      await ensureUserForEmail(email, (meta.full_name as string) ?? (meta.name as string) ?? null);
      return NextResponse.redirect(`${origin}/dashboard`);
    }
  }
  return NextResponse.redirect(`${origin}/login?error=auth`);
}
