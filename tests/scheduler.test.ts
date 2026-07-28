import { describe, it, expect, beforeEach } from "vitest";
import { vi } from "vitest";
import { db } from "../lib/db";
import { encryptToken } from "../lib/auth/crypto";
import { findDuePosts, processPost, reconcileStuckPosts } from "../lib/scheduler/runner";
import { GraphApiError, type GraphClient } from "../lib/instagram/graphClient";

async function createTestAccount(overrides: { pageTokenExpiresAt?: Date } = {}) {
  const token = encryptToken("test-token");
  const farFuture = new Date(Date.now() + 60 * 24 * 60 * 60 * 1000);
  return db.igAccount.create({
    data: {
      fbUserId: "fb-user",
      fbPageId: `fb-page-${Math.random()}`,
      fbPageName: "Test Page",
      igUserId: `ig-user-${Math.random()}`,
      igUsername: "test_account",
      encryptedUserToken: token.ciphertext,
      userTokenIv: token.iv,
      userTokenExpiresAt: farFuture,
      encryptedPageToken: token.ciphertext,
      pageTokenIv: token.iv,
      pageTokenExpiresAt: overrides.pageTokenExpiresAt ?? farFuture,
    },
  });
}

async function createScheduledPost(igAccountId: string, scheduledAt: Date) {
  return db.post.create({
    data: {
      igAccountId,
      mediaType: "IMAGE",
      status: "SCHEDULED",
      scheduledAt,
      caption: "hi",
      mediaItems: {
        create: [
          {
            fileName: "a.jpg",
            publicUrl: "https://example.com/a.jpg",
            mimeType: "image/jpeg",
            sizeBytes: 10,
            sortOrder: 0,
          },
        ],
      },
    },
    include: { mediaItems: true },
  });
}

beforeEach(async () => {
  await db.mediaItem.deleteMany();
  await db.post.deleteMany();
  await db.igAccount.deleteMany();
});

describe("findDuePosts", () => {
  it("returns only SCHEDULED posts whose scheduledAt has passed", async () => {
    const account = await createTestAccount();
    await createScheduledPost(account.id, new Date(Date.now() - 60_000));
    await createScheduledPost(account.id, new Date(Date.now() + 60_000));
    await db.post.create({ data: { igAccountId: account.id, mediaType: "IMAGE", status: "DRAFT" } });

    const due = await findDuePosts();
    expect(due).toHaveLength(1);
    expect(due[0].status).toBe("SCHEDULED");
  });
});

describe("processPost", () => {
  it("publishes successfully and marks the post PUBLISHED", async () => {
    const account = await createTestAccount();
    const post = await createScheduledPost(account.id, new Date(Date.now() - 1000));

    const client: GraphClient = {
      post: vi.fn().mockResolvedValueOnce({ id: "container-1" }).mockResolvedValueOnce({ id: "media-1" }),
      get: vi.fn(),
    };

    await processPost({ ...post, igAccount: account }, client);

    const updated = await db.post.findUniqueOrThrow({ where: { id: post.id } });
    expect(updated.status).toBe("PUBLISHED");
    expect(updated.igMediaId).toBe("media-1");
    expect(updated.publishedAt).not.toBeNull();
  });

  it("reverts to SCHEDULED with backoff and an incremented attemptCount on a retryable failure", async () => {
    const account = await createTestAccount();
    const post = await createScheduledPost(account.id, new Date(Date.now() - 1000));

    const client: GraphClient = {
      post: vi.fn().mockRejectedValueOnce(new GraphApiError("rate limited", { code: 4 })),
      get: vi.fn(),
    };

    await processPost({ ...post, igAccount: account }, client);

    const updated = await db.post.findUniqueOrThrow({ where: { id: post.id } });
    expect(updated.status).toBe("SCHEDULED");
    expect(updated.attemptCount).toBe(1);
    expect(updated.scheduledAt!.getTime()).toBeGreaterThan(Date.now());
  });

  it("marks FAILED immediately on a terminal error, without retrying", async () => {
    const account = await createTestAccount();
    const post = await createScheduledPost(account.id, new Date(Date.now() - 1000));

    const client: GraphClient = {
      post: vi.fn().mockRejectedValueOnce(new GraphApiError("invalid media", { code: 100 })),
      get: vi.fn(),
    };

    await processPost({ ...post, igAccount: account }, client);

    const updated = await db.post.findUniqueOrThrow({ where: { id: post.id } });
    expect(updated.status).toBe("FAILED");
    expect(updated.failureReason).toMatch(/invalid media/);
  });

  it("stops retrying and marks FAILED once attemptCount reaches the max", async () => {
    const account = await createTestAccount();
    const post = await createScheduledPost(account.id, new Date(Date.now() - 1000));
    await db.post.update({ where: { id: post.id }, data: { attemptCount: 2 } });

    const client: GraphClient = {
      post: vi.fn().mockRejectedValueOnce(new GraphApiError("rate limited", { code: 4 })),
      get: vi.fn(),
    };

    await processPost({ ...post, igAccount: account, attemptCount: 2 }, client);

    const updated = await db.post.findUniqueOrThrow({ where: { id: post.id } });
    expect(updated.status).toBe("FAILED");
    expect(updated.attemptCount).toBe(3);
  });

  it("marks FAILED without calling the Graph API when the page token has already expired", async () => {
    const account = await createTestAccount({ pageTokenExpiresAt: new Date(Date.now() - 1000) });
    const post = await createScheduledPost(account.id, new Date(Date.now() - 1000));

    const client: GraphClient = { post: vi.fn(), get: vi.fn() };
    await processPost({ ...post, igAccount: account }, client);

    expect(client.post).not.toHaveBeenCalled();
    const updated = await db.post.findUniqueOrThrow({ where: { id: post.id } });
    expect(updated.status).toBe("FAILED");
    expect(updated.failureReason).toMatch(/token expired/);
  });

  it("does not double-process a post that is no longer SCHEDULED (optimistic lock)", async () => {
    const account = await createTestAccount();
    const post = await createScheduledPost(account.id, new Date(Date.now() - 1000));
    await db.post.update({ where: { id: post.id }, data: { status: "PUBLISHING" } });

    const client: GraphClient = { post: vi.fn(), get: vi.fn() };
    await processPost({ ...post, status: "PUBLISHING", igAccount: account }, client);

    expect(client.post).not.toHaveBeenCalled();
  });
});

describe("reconcileStuckPosts", () => {
  it("resets posts stuck in PUBLISHING past the timeout back to SCHEDULED", async () => {
    const account = await createTestAccount();
    const post = await db.post.create({
      data: { igAccountId: account.id, mediaType: "IMAGE", status: "PUBLISHING" },
    });
    // Prisma stores SQLite DateTime columns as integer Unix-ms timestamps,
    // so the backdated value must match that representation, not an ISO string.
    await db.$executeRawUnsafe(
      `UPDATE Post SET updatedAt = ? WHERE id = ?`,
      Date.now() - 11 * 60 * 1000,
      post.id,
    );

    await reconcileStuckPosts();

    const updated = await db.post.findUniqueOrThrow({ where: { id: post.id } });
    expect(updated.status).toBe("SCHEDULED");
  });

  it("leaves recently-updated PUBLISHING posts alone", async () => {
    const account = await createTestAccount();
    const post = await db.post.create({
      data: { igAccountId: account.id, mediaType: "IMAGE", status: "PUBLISHING" },
    });

    await reconcileStuckPosts();

    const updated = await db.post.findUniqueOrThrow({ where: { id: post.id } });
    expect(updated.status).toBe("PUBLISHING");
  });
});
