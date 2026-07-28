import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { listPosts, createPost } from "@/lib/posts/service";
import { ValidationError } from "@/lib/posts/errors";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const posts = await listPosts(session.igAccountId, {
    status: searchParams.get("status") ?? undefined,
    from: searchParams.get("from") ?? undefined,
    to: searchParams.get("to") ?? undefined,
  });

  return NextResponse.json({ posts });
}

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  const body = await req.json();
  try {
    const post = await createPost(session.igAccountId, body);
    return NextResponse.json({ post }, { status: 201 });
  } catch (err) {
    if (err instanceof ValidationError) {
      return NextResponse.json({ error: err.details ?? err.message }, { status: 400 });
    }
    throw err;
  }
}
