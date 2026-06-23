import "server-only";

// Email sender. Uses SMTP from env (free: any SMTP, e.g. a Gmail App Password).
// If SMTP is not configured it is a safe no-op that just logs — the app stays
// fully functional without email.
export function emailConfigured(): boolean {
  return !!(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

export async function sendMail(
  to: string[],
  subject: string,
  html: string,
): Promise<{ sent: boolean; reason?: string }> {
  const recipients = to.filter(Boolean);
  if (recipients.length === 0) return { sent: false, reason: "no recipients" };
  if (!emailConfigured()) {
    console.log(`[email] (not configured) would send "${subject}" to ${recipients.join(", ")}`);
    return { sent: false, reason: "smtp not configured" };
  }
  try {
    const nodemailer = (await import("nodemailer")).default;
    const transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT ?? 587),
      secure: process.env.SMTP_SECURE === "true",
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });
    await transport.sendMail({
      from: process.env.SMTP_FROM ?? process.env.SMTP_USER,
      to: recipients.join(", "),
      subject,
      html,
    });
    return { sent: true };
  } catch (err) {
    console.warn("[email] send failed:", (err as Error).message);
    return { sent: false, reason: (err as Error).message };
  }
}
