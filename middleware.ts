import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

// Auth gating only applies in production (AUTH_MODE=supabase). In dev mode the
// built-in user switcher is used and the middleware is a no-op.
export async function middleware(request: NextRequest) {
  if ((process.env.AUTH_MODE ?? "dev") !== "supabase") return NextResponse.next();

  // Never touch cookies on the OAuth callback — it would clobber the PKCE
  // verifier and break Google's code exchange. Let the route handler run.
  if (request.nextUrl.pathname.startsWith("/auth")) return NextResponse.next();

  const { response, user, enabled } = await updateSession(request);
  if (!enabled) return response; // supabase mode but not configured yet

  const path = request.nextUrl.pathname;
  const isPublic = path.startsWith("/login") || path.startsWith("/auth");

  if (!user && !isPublic) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  if (user && path.startsWith("/login")) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }
  return response;
}

export const config = {
  // run on app routes; skip Next internals, static files and ALL API routes
  // (route handlers self-authorize — they don't need the page-redirect gate).
  matcher: ["/((?!_next/static|_next/image|favicon.ico|api/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
