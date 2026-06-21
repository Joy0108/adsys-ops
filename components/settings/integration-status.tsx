import * as React from "react";
import {
  Database,
  KeyRound,
  Sparkles,
  Slack,
  CheckCircle2,
  CircleDashed,
  Circle,
} from "lucide-react";
import { cn } from "@/lib/utils";

type Tone = "live" | "default" | "off";

export type IntegrationRow = {
  key: string;
  label: string;
  icon: React.ReactNode;
  status: string;
  tone: Tone;
  hint: string;
};

const TONE_DOT: Record<Tone, string> = {
  live: "bg-success",
  default: "bg-warning",
  off: "bg-muted-foreground/40",
};

const TONE_TEXT: Record<Tone, string> = {
  live: "text-success",
  default: "text-warning",
  off: "text-muted-foreground",
};

const TONE_ICON: Record<Tone, React.ReactNode> = {
  live: <CheckCircle2 className="h-3.5 w-3.5" />,
  default: <CircleDashed className="h-3.5 w-3.5" />,
  off: <Circle className="h-3.5 w-3.5" />,
};

export type IntegrationEnv = {
  dbMode: string;
  authMode: string;
  aiProvider: string;
  slackConfigured: boolean;
  geminiConfigured: boolean;
};

function buildRows(env: IntegrationEnv): IntegrationRow[] {
  const { dbMode, authMode, aiProvider, slackConfigured, geminiConfigured } = env;

  // Database
  const isCloud = dbMode === "cloud" || dbMode === "supabase";
  const dbRow: IntegrationRow = {
    key: "database",
    label: "Database",
    icon: <Database className="h-4 w-4" />,
    status: isCloud ? "Supabase cloud" : "Local PGlite",
    tone: isCloud ? "live" : "default",
    hint: isCloud
      ? "Connected to a hosted Postgres. Data persists across deploys."
      : "Running on an embedded PGlite store. Set DATABASE_URL (and APP_DB_MODE=cloud) in .env.local to use Supabase.",
  };

  // Auth
  const isSupabaseAuth = authMode === "supabase";
  const authRow: IntegrationRow = {
    key: "auth",
    label: "Authentication",
    icon: <KeyRound className="h-4 w-4" />,
    status: isSupabaseAuth ? "Supabase Auth" : "Dev switcher",
    tone: isSupabaseAuth ? "live" : "default",
    hint: isSupabaseAuth
      ? "Sessions resolve from the signed-in Supabase user."
      : "Anyone can switch identity from the topbar. Set AUTH_MODE=supabase in .env.local to require sign-in.",
  };

  // AI provider
  const provider = aiProvider.toLowerCase();
  const isLLM = provider === "gemini" || provider === "claude";
  const providerLabel =
    provider === "gemini"
      ? "Gemini"
      : provider === "claude"
        ? "Claude"
        : "Rules (offline)";
  let aiTone: Tone = "default";
  if (provider === "gemini") aiTone = geminiConfigured ? "live" : "off";
  else if (provider === "claude") aiTone = "live";
  const aiRow: IntegrationRow = {
    key: "ai",
    label: "AI provider",
    icon: <Sparkles className="h-4 w-4" />,
    status: providerLabel,
    tone: aiTone,
    hint:
      provider === "gemini"
        ? geminiConfigured
          ? "Gemini parses Slack messages into structured ops events."
          : "AI_PROVIDER=gemini is set but GEMINI_API_KEY is missing. Add it to .env.local to enable LLM parsing."
        : isLLM
          ? "LLM parsing is active for Slack-to-ops events."
          : "Deterministic rules handle Slack parsing — no API key needed. Set AI_PROVIDER=gemini + GEMINI_API_KEY for richer parsing.",
  };

  // Slack
  const slackRow: IntegrationRow = {
    key: "slack",
    label: "Slack",
    icon: <Slack className="h-4 w-4" />,
    status: slackConfigured ? "Connected" : "Not connected",
    tone: slackConfigured ? "live" : "off",
    hint: slackConfigured
      ? "The bot listens on the 4 ops channels and drafts events from messages."
      : "Manual entry still works fully. Set SLACK_BOT_TOKEN in .env.local to ingest real Slack messages.",
  };

  return [dbRow, authRow, aiRow, slackRow];
}

export function IntegrationStatus({ env }: { env: IntegrationEnv }) {
  const rows = buildRows(env);

  return (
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
  );
}
