import { NextResponse } from "next/server";
import { processMessage } from "@/lib/ai/engine";
import { intentForChannel } from "@/lib/slack/router";

export const runtime = "nodejs";

// Local Slack simulator: POST { channel, text } -> runs the AI pipeline.
// Lets you demo the full Slack→record flow without a real Slack app.
export async function POST(req: Request) {
  const { channel, text } = await req.json().catch(() => ({}));
  if (!text) return NextResponse.json({ error: "text required" }, { status: 400 });
  const result = await processMessage({
    text,
    channel,
    priorIntent: intentForChannel(channel),
  });
  return NextResponse.json(result);
}
