import { NextRequest, NextResponse } from "next/server";

const PUBLIC_PREFIXES = ["/login", "/api/auth", "/api/cron", "/manifest.webmanifest", "/sw.js", "/icons", "/uploads"];
const PROTECTED_PREFIXES = ["/calendar", "/posts"];

// Lightweight cookie-presence check to bounce unauthenticated page loads
// quickly. Full JWT verification + expiry checks still happen in
// getSession() within each page/route handler (next/headers is not
// available in edge middleware, so this is a cheap pre-filter, not the
// source of truth for auth).
export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (PUBLIC_PREFIXES.some((p) => pathname.startsWith(p))) {
    return NextResponse.next();
  }

  const hasSession = req.cookies.has("ig_scheduler_session");
  if (!hasSession && PROTECTED_PREFIXES.some((p) => pathname.startsWith(p))) {
    return NextResponse.redirect(new URL("/login", req.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
