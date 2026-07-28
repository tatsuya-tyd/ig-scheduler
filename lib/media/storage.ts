import { writeFile, mkdir, unlink } from "fs/promises";
import path from "path";
import { randomBytes } from "crypto";

const UPLOAD_DIR = process.env.MEDIA_UPLOAD_DIR || "./public/uploads";
const PUBLIC_BASE_URL = process.env.PUBLIC_BASE_URL || "http://localhost:3000";

const ALLOWED_IMAGE_TYPES = new Set(["image/jpeg", "image/png"]);
const ALLOWED_VIDEO_TYPES = new Set(["video/mp4", "video/quicktime"]);

export function validateMediaFile(file: { type: string; size: number }): void {
  const maxImageBytes = Number(process.env.MAX_IMAGE_SIZE_MB || 8) * 1024 * 1024;
  const maxVideoBytes = Number(process.env.MAX_VIDEO_SIZE_MB || 100) * 1024 * 1024;

  const isImage = ALLOWED_IMAGE_TYPES.has(file.type);
  const isVideo = ALLOWED_VIDEO_TYPES.has(file.type);
  if (!isImage && !isVideo) {
    throw new Error(`Unsupported file type: ${file.type}. Allowed: JPEG, PNG, MP4, MOV.`);
  }
  const maxBytes = isImage ? maxImageBytes : maxVideoBytes;
  if (file.size > maxBytes) {
    throw new Error(
      `File too large: ${(file.size / 1024 / 1024).toFixed(1)}MB exceeds the ${(maxBytes / 1024 / 1024).toFixed(0)}MB limit.`,
    );
  }
}

function extensionFor(mimeType: string): string {
  switch (mimeType) {
    case "image/jpeg":
      return "jpg";
    case "image/png":
      return "png";
    case "video/mp4":
      return "mp4";
    case "video/quicktime":
      return "mov";
    default:
      return "bin";
  }
}

export function buildPublicUrl(fileName: string): string {
  return `${PUBLIC_BASE_URL.replace(/\/$/, "")}/uploads/${fileName}`;
}

/** Saves an uploaded file under public/uploads so Next.js serves it statically at a public URL. */
export async function saveUploadedFile(
  buffer: Buffer,
  mimeType: string,
): Promise<{ fileName: string; publicUrl: string }> {
  await mkdir(UPLOAD_DIR, { recursive: true });
  const fileName = `${Date.now()}-${randomBytes(8).toString("hex")}.${extensionFor(mimeType)}`;
  await writeFile(path.join(UPLOAD_DIR, fileName), buffer);
  return { fileName, publicUrl: buildPublicUrl(fileName) };
}

export async function deleteFile(fileName: string): Promise<void> {
  await unlink(path.join(UPLOAD_DIR, fileName)).catch(() => {
    // already gone — nothing to do
  });
}
