import type { Intent } from "@/lib/ai/types";

// Default mapping by channel name keyword.
const NAME_INTENT: { match: RegExp; intent: Intent }[] = [
  { match: /daily|standup|update/i, intent: "daily_update" },
  { match: /purchase|procure|buy|request/i, intent: "purchase_request" },
  { match: /inventory|stock|reagent/i, intent: "inventory_signal" },
  { match: /approval|po-|sign/i, intent: "approval" },
];

/** Parse SLACK_CHANNEL_MAP="C123:purchase_request,C456:daily_update" */
function envMap(): Record<string, Intent> {
  const raw = process.env.SLACK_CHANNEL_MAP;
  if (!raw) return {};
  const out: Record<string, Intent> = {};
  for (const pair of raw.split(",")) {
    const [id, intent] = pair.split(":").map((s) => s.trim());
    if (id && intent) out[id] = intent as Intent;
  }
  return out;
}

/** Resolve a channel (id or name) to the prior intent for the AI engine. */
export function intentForChannel(channel?: string): Intent {
  if (!channel) return "unknown";
  const map = envMap();
  if (map[channel]) return map[channel];
  for (const { match, intent } of NAME_INTENT) if (match.test(channel)) return intent;
  return "unknown";
}

export const DEMO_CHANNELS = [
  { id: "daily-updates", label: "#daily-updates", intent: "daily_update" as Intent },
  { id: "purchase-request-report", label: "#purchase-request-report", intent: "purchase_request" as Intent },
  { id: "inventory-alerts", label: "#inventory-alerts", intent: "inventory_signal" as Intent },
  { id: "po-approvals", label: "#po-approvals", intent: "approval" as Intent },
];
