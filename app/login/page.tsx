import { redirect } from "next/navigation";
import { Activity } from "lucide-react";
import { Logo } from "@/components/shell/logo";
import { ALLOWED_EMAIL_DOMAIN } from "@/lib/auth/config";
import { supabaseEnabled } from "@/lib/supabase/server";
import { LoginForm } from "@/components/auth/login-form";

export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const sp = await searchParams;
  const mode = process.env.AUTH_MODE ?? "dev";

  // In dev mode there is no login — the in-app user switcher handles identity.
  if (mode !== "supabase" || !supabaseEnabled()) redirect("/dashboard");

  const errorMsg =
    sp.error === "domain"
      ? `Only @${ALLOWED_EMAIL_DOMAIN} accounts can sign in.`
      : sp.error
        ? "Sign-in failed. Please try again."
        : null;

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center text-center">
          <Logo className="mb-3 h-12 w-12 rounded-xl" />
          <h1 className="text-xl font-semibold">Adsys Ops</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Sign in to your operations command center
          </p>
        </div>

        <div className="rounded-2xl border bg-card p-6 shadow-sm">
          {errorMsg && (
            <div className="mb-4 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {errorMsg}
            </div>
          )}
          <LoginForm allowedDomain={ALLOWED_EMAIL_DOMAIN} />
        </div>

        <p className="mt-4 text-center text-[11px] text-muted-foreground">
          {ALLOWED_EMAIL_DOMAIN
            ? `Restricted to @${ALLOWED_EMAIL_DOMAIN} accounts.`
            : "Use your work account."}
          {" "}New here? Sign in once and an admin will assign your role.
        </p>
      </div>
    </div>
  );
}
