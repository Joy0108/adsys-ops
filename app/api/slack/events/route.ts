import { NextResponse } from "next/server";
import { verifySlackSignature } from "@/lib/slack/verify";
import { intentForChannel } from "@/lib/slack/router";
import { processMessage } from "@/lib/ai/engine";
import { resultCard } from "@/lib/slack/cards";
import { postToSlack, resolveSlackUser } from "@/lib/slack/client";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const raw = await req.text();
  const valid = verifySlackSignature(
    process.env.SLACK_SIGNING_SECRET,
    req.headers.get("x-slack-signature"),
    req.headers.get("x-slack-request-timestamp"),
    raw,
  );
  if (!valid) return new NextResponse("invalid signature", { status: 401 });

  const body = JSON.parse(raw || "{}");

  // URL verification handshake
  if (body.type === "url_verification") {
    return NextResponse.json({ challenge: body.challenge });
  }

  if (body.type === "event_callback" && body.event?.type === "message") {
    const ev = body.event;
    // ignore bot echoes / edits / joins
    if (ev.bot_id || ev.subtype || !ev.text) return NextResponse.json({ ok: true });

    const channelName = body.event.channel_name ?? body.event.channel;
    const result = await processMessage({
      text: ev.text,
      channel: channelName,
      priorIntent: intentForChannel(channelName),
      slackTs: ev.ts,
      userId: await resolveSlackUser(ev.user),
    });

    // reply in-thread with the result card (no-op if no bot token)
    await postToSlack(ev.channel, { ...resultCard(result, ev.text), text: result.summary });
  }

  return NextResponse.json({ ok: true });
}
