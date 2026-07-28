import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { validateMediaFile, saveUploadedFile } from "@/lib/media/storage";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Missing file" }, { status: 400 });
  }

  try {
    validateMediaFile({ type: file.type, size: file.size });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Invalid file" }, { status: 400 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const { fileName, publicUrl } = await saveUploadedFile(buffer, file.type);

  return NextResponse.json({
    fileName,
    publicUrl,
    mimeType: file.type,
    sizeBytes: file.size,
  });
}
