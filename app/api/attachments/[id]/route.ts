import { getAttachmentData } from "@/lib/domain/attachments";

export const runtime = "nodejs";

// Serves a stored attachment (decoded from its data URL) so it can be opened
// or downloaded anytime. Fully self-contained — no external storage.
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const row = await getAttachmentData(id);
  if (!row) return new Response("Not found", { status: 404 });

  const m = row.dataUrl.match(/^data:([^;]+);base64,(.*)$/s);
  if (!m) return new Response("Invalid attachment data", { status: 500 });

  const buf = Buffer.from(m[2], "base64");
  return new Response(buf, {
    headers: {
      "Content-Type": row.mimeType ?? m[1] ?? "application/octet-stream",
      "Content-Disposition": `inline; filename="${row.fileName.replace(/"/g, "")}"`,
      "Cache-Control": "private, max-age=300",
    },
  });
}
