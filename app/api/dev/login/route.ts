import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { createSession } from "@/lib/auth/session";

export const runtime = "nodejs";

/**
 * Dev-only convenience: logs in as the first seeded IgAccount so first-time
 * users can see the calendar UI without going through real Facebook OAuth.
 * `next build`/`next start` set NODE_ENV=production, so this 404s outside
 * local development.
 */
export async function POST(req: NextRequest) {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const account = await db.igAccount.findFirst({ orderBy: { createdAt: "asc" } });
  if (!account) {
    return NextResponse.redirect(new URL("/login?error=no_seed_account", req.url));
  }

  await createSession({ igAccountId: account.id });
  return NextResponse.redirect(new URL("/calendar", req.url));
}
