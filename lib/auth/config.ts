// Auth config shared by client + server. Only NEXT_PUBLIC_* env + pure helpers
// belong here so it is safe to import anywhere.

/** Sign-in is restricted to this email domain. Empty string = allow any domain. */
export const ALLOWED_EMAIL_DOMAIN = (
  process.env.NEXT_PUBLIC_ALLOWED_EMAIL_DOMAIN ?? "adsys.in"
)
  .trim()
  .toLowerCase();

export function isAllowedEmail(email?: string | null): boolean {
  if (!email) return false;
  if (!ALLOWED_EMAIL_DOMAIN) return true;
  return email.trim().toLowerCase().endsWith("@" + ALLOWED_EMAIL_DOMAIN);
}
