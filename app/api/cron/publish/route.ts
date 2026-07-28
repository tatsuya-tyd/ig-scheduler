import { NextRequest, NextResponse } from "next/server";
import { tick } from "@/lib/scheduler/runner";

export const runtime = "nodejs";

/**
 * Manually/externally triggerable publish check — useful as a fallback on
 * hosts without a persistent process, and for local testing via curl:
 *   curl -X POST localhost:3000/api/cron/publish -H "Authorization: Bearer $CRON_SECRET"
 */
export async function POST(req: NextRequest) {
  const expected = process.env.CRON_SECRET;
  const provided = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!expected || provided !== expected) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  await tick();
  return NextResponse.json({ ok: true });
}
