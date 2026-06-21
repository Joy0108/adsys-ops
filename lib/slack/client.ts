import "server-only";

/** Post a Block Kit message to a channel. No-op (logs) when no bot token is set. */
export async function postToSlack(channel: string, payload: { blocks: any[]; text?: string }) {
  const token = process.env.SLACK_BOT_TOKEN;
  if (!token) {
    console.log("[slack] (dry-run, no SLACK_BOT_TOKEN) would post to", channel);
    return { ok: false, dryRun: true };
  }
  try {
    const { WebClient } = await import("@slack/web-api");
    const web = new WebClient(token);
    const res = await web.chat.postMessage({ channel, text: payload.text ?? "Adsys Ops", blocks: payload.blocks });
    return { ok: res.ok };
  } catch (err) {
    console.warn("[slack] post failed:", (err as Error).message);
    return { ok: false, error: (err as Error).message };
  }
}

/** Resolve (or create) a local user from a Slack user id/profile. Best-effort. */
export async function resolveSlackUser(_slackUserId?: string): Promise<string | null> {
  // Phase 1: map slack_user_id -> users.slack_user_id. For now, unattributed.
  return null;
}
