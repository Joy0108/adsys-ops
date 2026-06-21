import crypto from "node:crypto";

/** Verify a Slack request signature (v0). Returns true if valid or if no signing
 *  secret is configured (dev). */
export function verifySlackSignature(
  signingSecret: string | undefined,
  signature: string | null,
  timestamp: string | null,
  rawBody: string,
): boolean {
  if (!signingSecret) return true; // dev / simulator
  if (!signature || !timestamp) return false;
  // reject replays older than 5 minutes
  if (Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) return false;
  const base = `v0:${timestamp}:${rawBody}`;
  const hmac = "v0=" + crypto.createHmac("sha256", signingSecret).update(base).digest("hex");
  try {
    return crypto.timingSafeEqual(Buffer.from(hmac), Buffer.from(signature));
  } catch {
    return false;
  }
}
