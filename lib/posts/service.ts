import { db } from "@/lib/db";
import { deleteFile } from "@/lib/media/storage";
import { postInputSchema, deriveMediaType, type PostInput } from "@/lib/validation/postSchema";
import { ValidationError, NotFoundError, ConflictError } from "./errors";

const EDITABLE_STATUSES = new Set(["DRAFT", "SCHEDULED", "FAILED"]);

export interface ListPostsFilter {
  status?: string;
  from?: string;
  to?: string;
}

export async function listPosts(igAccountId: string, filter: ListPostsFilter) {
  const { status, from, to } = filter;
  return db.post.findMany({
    where: {
      igAccountId,
      ...(status ? { status } : {}),
      ...(from || to
        ? {
            OR: [
              { scheduledAt: { gte: from ? new Date(from) : undefined, lte: to ? new Date(to) : undefined } },
              { createdAt: { gte: from ? new Date(from) : undefined, lte: to ? new Date(to) : undefined } },
            ],
          }
        : {}),
    },
    include: { mediaItems: { orderBy: { sortOrder: "asc" } } },
    orderBy: [{ scheduledAt: "asc" }, { createdAt: "desc" }],
  });
}

export async function getOwnedPost(igAccountId: string, id: string) {
  const post = await db.post.findUnique({ where: { id }, include: { mediaItems: true } });
  if (!post || post.igAccountId !== igAccountId) throw new NotFoundError();
  return post;
}

function parseInput(body: unknown): PostInput {
  const parsed = postInputSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError("Invalid post input", parsed.error.flatten());
  }
  const input = parsed.data;
  if (input.scheduledAt) {
    const scheduledAt = new Date(input.scheduledAt);
    if (scheduledAt.getTime() <= Date.now()) {
      throw new ValidationError("scheduledAt must be in the future");
    }
  }
  return input;
}

function parseMediaType(input: PostInput) {
  try {
    return deriveMediaType(input.mediaItems);
  } catch (err) {
    throw new ValidationError(err instanceof Error ? err.message : "Invalid media items");
  }
}

export async function createPost(igAccountId: string, body: unknown) {
  const input = parseInput(body);
  const mediaType = parseMediaType(input);

  return db.post.create({
    data: {
      igAccountId,
      caption: input.caption,
      mediaType,
      status: input.scheduledAt ? "SCHEDULED" : "DRAFT",
      scheduledAt: input.scheduledAt ? new Date(input.scheduledAt) : null,
      mediaItems: {
        create: input.mediaItems.map((item) => ({
          fileName: item.fileName,
          publicUrl: item.publicUrl,
          mimeType: item.mimeType,
          sizeBytes: item.sizeBytes,
          sortOrder: item.sortOrder,
        })),
      },
    },
    include: { mediaItems: true },
  });
}

export async function updatePost(igAccountId: string, id: string, body: unknown) {
  const existing = await getOwnedPost(igAccountId, id);
  if (!EDITABLE_STATUSES.has(existing.status)) {
    throw new ConflictError(`Cannot edit a post with status ${existing.status}`);
  }

  const input = parseInput(body);
  const mediaType = parseMediaType(input);

  // Drop media files that are no longer referenced by the edited post.
  const keptUrls = new Set(input.mediaItems.map((m) => m.publicUrl));
  const removed = existing.mediaItems.filter((m) => !keptUrls.has(m.publicUrl));
  await Promise.all(removed.map((m) => deleteFile(m.fileName)));

  return db.$transaction(async (tx) => {
    await tx.mediaItem.deleteMany({ where: { postId: existing.id } });
    return tx.post.update({
      where: { id: existing.id },
      data: {
        caption: input.caption,
        mediaType,
        status: input.scheduledAt ? "SCHEDULED" : "DRAFT",
        scheduledAt: input.scheduledAt ? new Date(input.scheduledAt) : null,
        failureReason: null,
        attemptCount: 0,
        mediaItems: {
          create: input.mediaItems.map((item) => ({
            fileName: item.fileName,
            publicUrl: item.publicUrl,
            mimeType: item.mimeType,
            sizeBytes: item.sizeBytes,
            sortOrder: item.sortOrder,
          })),
        },
      },
      include: { mediaItems: true },
    });
  });
}

export async function deletePost(igAccountId: string, id: string) {
  const existing = await getOwnedPost(igAccountId, id);
  if (existing.status === "PUBLISHING") {
    throw new ConflictError("Cannot delete a post that is currently publishing");
  }

  await Promise.all(existing.mediaItems.map((m) => deleteFile(m.fileName)));
  await db.post.delete({ where: { id: existing.id } });
}
