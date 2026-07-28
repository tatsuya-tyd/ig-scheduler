import { NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { buildAuthUrl } from "@/lib/auth/facebook";
import { setOAuthState } from "@/lib/auth/session";

export const runtime = "nodejs";

export async function GET() {
  const state = randomBytes(16).toString("hex");
  setOAuthState(state);
  const url = buildAuthUrl(state);
  return NextResponse.redirect(url);
}
