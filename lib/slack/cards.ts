import type { ProcessResult } from "@/lib/ai/engine";

// Slack Block Kit message builders. Used when a bot token is configured.

export function resultCard(r: ProcessResult, rawText: string) {
  const verb = r.committed ? "✅ Logged" : "📝 Detected";
  const blocks: any[] = [
    {
      type: "section",
      text: { type: "mrkdwn", text: `*${verb}:* ${r.summary}\n_${r.intent} · ${(r.confidence * 100).toFixed(0)}% confidence · ${r.model}_` },
    },
    { type: "context", elements: [{ type: "mrkdwn", text: `> ${rawText}` }] },
  ];

  if (r.committed) {
    blocks.push({
      type: "actions",
      elements: [
        { type: "button", text: { type: "plain_text", text: "Undo" }, style: "danger", action_id: "undo", value: r.eventId },
        { type: "button", text: { type: "plain_text", text: "Edit in app" }, url: appUrl("/insights?tab=inbox") },
      ],
    });
  } else {
    blocks.push({
      type: "actions",
      elements: [
        { type: "button", text: { type: "plain_text", text: "Confirm" }, style: "primary", action_id: "confirm", value: r.eventId },
        { type: "button", text: { type: "plain_text", text: "Reject" }, style: "danger", action_id: "reject", value: r.eventId },
        { type: "button", text: { type: "plain_text", text: "Edit in app" }, url: appUrl("/insights?tab=inbox") },
      ],
    });
  }
  return { blocks };
}

function appUrl(path: string) {
  const base = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  return base + path;
}
