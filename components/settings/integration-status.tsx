import * as React from "react";
import { Database, KeyRound, Mail, ServerOff } from "lucide-react";
import { cn } from "@/lib/utils";

type Tone = "live" | "local";

export type IntegrationRow = {
  key: string;
  label: string;
  icon: React.ReactNode;
  status: string;
  tone: Tone;
  hint: string;
};

const TONE_DOT: Record<Tone, string> = {
  // green = live/cloud, amber = local/dev
  live: "bg-success",
  local: "bg-warning",
};

const TONE_TEXT: Record<Tone, string> = {
  live: "text-success",
  local: "text-warning",
};

export type IntegrationEnv = {
  /** "cloud" | "supabase" (live) or "local" (PGlite). */
  dbMode: string;
  /** "supabase" (live) or "dev" (switcher). */
  authMode: string;
  /** true when SMTP_* is configured so digest emails actually send. */
  emailConfigured: boolean;
};

function buildRows(env: IntegrationEnv): IntegrationRow[] {
  const { dbMode, authMode, emailConfigured } = env;

  // Database — green when running on hosted Supabase, amber on embedded PGlite.
  const isCloud = dbMode === "cloud" || dbMode === "supabase";
  const dbRow: IntegrationRow = {
    key: "database",
    label: "Database",
    icon: <Database className="h-4 w-4" />,
    status: isCloud ? "Supabase cloud" : "Local PGlite",
    tone: isCloud ? "live" : "local",
    hint: isCloud
      ? "Connected to hosted Postgres — data persists across deploys."
      : "Running on an embedded PGlite store. Set DATABASE_URL (and APP_DB_MODE=cloud) in .env.local to switch to Supabase cloud.",
  };

  // Auth — green on Supabase Auth, amber on the dev identity switcher.
  const isSupabaseAuth = authMode === "supabase";
  const authRow: IntegrationRow = {
    key: "auth",
    label: "Authentication",
    icon: <KeyRound className="h-4 w-4" />,
    status: isSupabaseAuth ? "Supabase Auth" : "Dev switcher",
    tone: isSupabaseAuth ? "live" : "local",
    hint: isSupabaseAuth
      ? "Sessions resolve from the signed-in Supabase user."
      : "Identity is chosen from the topbar switcher — handy for testing roles. Set AUTH_MODE=supabase in .env.local to require sign-in.",
  };

  // Email — green when SMTP is configured, amber when notifications are logged
  // only. Either way the app stays fully functional.
  const emailRow: IntegrationRow = {
    key: "email",
    label: "Email",
    icon: <Mail className="h-4 w-4" />,
    status: emailConfigured ? "Configured" : "Not configured",
    tone: emailConfigured ? "live" : "local",
    hint: emailConfigured
      ? "Notification digests send over your SMTP server to the recipients below."
      : "Notifications are logged in-app until SMTP is set. Add SMTP_HOST, SMTP_USER and SMTP_PASS to .env.local to start delivering email.",
  };

  return [dbRow, authRow, emailRow];
}

export function IntegrationStatus({ env }: { env: IntegrationEnv }) {
  const rows = buildRows(env);

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        {rows.map((row) => (
          <div
            key={row.key}
            className="flex items-start gap-3 rounded-xl border bg-card/40 p-4"
          >
            <div className="mt-0.5 text-muted-foreground">{row.icon}</div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium">{row.label}</span>
                <span
                  className={cn(
                    "inline-flex items-center gap-1.5 text-xs font-medium",
                    TONE_TEXT[row.tone],
                  )}
                >
                  <span
                    className={cn(
                      "h-2 w-2 rounded-full",
                      TONE_DOT[row.tone],
                      row.tone === "live" && "animate-pulse",
                    )}
                  />
                  {row.status}
                </span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                {row.hint}
              </p>
            </div>
          </div>
        ))}
      </div>

      <div className="flex items-start gap-2 rounded-lg border bg-muted/40 p-3 text-muted-foreground">
        <ServerOff className="mt-0.5 h-4 w-4 shrink-0" />
        <p className="text-xs leading-relaxed">
          <span className="font-medium text-foreground">
            Adsys Ops is self-contained.
          </span>{" "}
          Every task, request, order, payment and stock movement is entered and
          tracked directly in-app. Email is the only optional add-on — and the
          app runs perfectly without it.
        </p>
      </div>
    </div>
  );
}
