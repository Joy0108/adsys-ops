import { NextResponse } from "next/server";
import { verifySlackSignature } from "@/lib/slack/verify";
import { confirmEvent, rejectEvent, undoEvent } from "@/lib/ai/engine";

export const runtime = "nodejs";

// Slack sends interactive payloads as application/x-www-form-urlencoded `payload=...`
export async function POST(req: Request) {
  const raw = await req.text();
  const valid = verifySlackSignature(
    process.env.SLACK_SIGNING_SECRET,
    req.headers.get("x-slack-signature"),
    req.headers.get("x-slack-request-timestamp"),
    raw,
  );
  if (!valid) return new NextResponse("invalid signature", { status: 401 });

  const params = new URLSearchParams(raw);
  const payload = JSON.parse(params.get("payload") ?? "{}");
  const action = payload.actions?.[0];
  if (!action) return NextResponse.json({ ok: true });

  const eventId = action.value as string;
  switch (action.action_id) {
    case "confirm":
      await confirmEvent(eventId);
      return NextResponse.json({ text: "✅ Confirmed and saved." });
    case "reject":
      await rejectEvent(eventId);
      return NextResponse.json({ text: "🗑️ Rejected." });
    case "undo":
      await undoEvent(eventId);
      return NextResponse.json({ text: "↩️ Undone." });
    default:
      return NextResponse.json({ ok: true });
  }
}
