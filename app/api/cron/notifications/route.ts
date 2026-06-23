import { NextResponse } from "next/server";
import { checkAndNotify } from "@/lib/domain/notifications";

export const runtime = "nodejs";

// Evaluates notification conditions (delayed requests, stale draft orders, items
// at reorder point) and emails a digest of new issues to the configured recipients.
// Wire to Vercel Cron (e.g. daily) in production; can also be hit manually.
// Optionally protect with CRON_SECRET (Authorization: Bearer <secret>).
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret) {
    const auth = req.headers.get("authorization");
    if (auth !== `Bearer ${secret}`) return new NextResponse("unauthorized", { status: 401 });
  }
  const result = await checkAndNotify();
  return NextResponse.json({ ok: true, ...result });
}
