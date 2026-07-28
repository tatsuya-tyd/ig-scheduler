import { NextRequest, NextResponse } from "next/server";
import { getPendingConnection, clearPendingConnection } from "@/lib/auth/session";
import { finalizeConnection } from "@/lib/auth/connectAccount";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const form = await req.formData();
  const igUserId = form.get("igUserId");

  const pending = await getPendingConnection();
  if (!pending || typeof igUserId !== "string") {
    return NextResponse.redirect(new URL("/login?error=session_expired", req.url));
  }

  const candidate = pending.candidates.find((c) => c.igUserId === igUserId);
  if (!candidate) {
    return NextResponse.redirect(new URL("/login?error=invalid_selection", req.url));
  }

  await finalizeConnection({
    fbUserId: pending.fbUserId,
    userAccessToken: pending.userAccessToken,
    userTokenExpiresIn: pending.userTokenExpiresIn,
    pageId: candidate.pageId,
    pageName: candidate.pageName,
    pageAccessToken: candidate.pageAccessToken,
    igUserId: candidate.igUserId,
    igUsername: candidate.igUsername,
  });
  clearPendingConnection();

  return NextResponse.redirect(new URL("/calendar", req.url));
}
