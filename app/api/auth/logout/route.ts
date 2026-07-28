import { NextRequest, NextResponse } from "next/server";
import { clearSession } from "@/lib/auth/session";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  clearSession();
  return NextResponse.redirect(new URL("/login", req.url));
}
