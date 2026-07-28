import { describe, it, expect, beforeEach } from "vitest";
import { db } from "../lib/db";
import { encryptToken } from "../lib/auth/crypto";
import { listPosts, getOwnedPost, createPost, updatePost, deletePost } from "../lib/posts/service";
import { ValidationError, NotFoundError, ConflictError } from "../lib/posts/errors";

async function createTestAccount() {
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
      pageTokenExpiresAt: farFuture,
    },
  });
}

function validInput(overrides: Record<string, unknown> = {}) {
  return {
    caption: "hello",
    mediaItems: [
      { fileName: "a.jpg", publicUrl: "https://example.com/a.jpg", mimeType: "image/jpeg", sizeBytes: 10, sortOrder: 0 },
    ],
    ...overrides,
  };
}

beforeEach(async () => {
  await db.mediaItem.deleteMany();
  await db.post.deleteMany();
  await db.igAccount.deleteMany();
});

describe("createPost", () => {
  it("creates a DRAFT when scheduledAt is omitted", async () => {
    const account = await createTestAccount();
    const post = await createPost(account.id, validInput());
    expect(post.status).toBe("DRAFT");
    expect(post.mediaType).toBe("IMAGE");
  });

  it("creates a SCHEDULED post for a future scheduledAt", async () => {
    const account = await createTestAccount();
    const scheduledAt = new Date(Date.now() + 60_000).toISOString();
    const post = await createPost(account.id, validInput({ scheduledAt }));
    expect(post.status).toBe("SCHEDULED");
  });

  it("rejects a past scheduledAt", async () => {
    const account = await createTestAccount();
    const scheduledAt = new Date(Date.now() - 60_000).toISOString();
    await expect(createPost(account.id, validInput({ scheduledAt }))).rejects.toBeInstanceOf(ValidationError);
  });

  it("rejects invalid input shape", async () => {
    const account = await createTestAccount();
    await expect(createPost(account.id, { caption: "hi", mediaItems: [] })).rejects.toBeInstanceOf(ValidationError);
  });
});

describe("listPosts", () => {
  it("only returns posts belonging to the given account", async () => {
    const account = await createTestAccount();
    const other = await createTestAccount();
    await createPost(account.id, validInput());
    await createPost(other.id, validInput());

    const posts = await listPosts(account.id, {});
    expect(posts).toHaveLength(1);
  });

  it("filters by status", async () => {
    const account = await createTestAccount();
    await createPost(account.id, validInput());
    const scheduledAt = new Date(Date.now() + 60_000).toISOString();
    await createPost(account.id, validInput({ scheduledAt }));

    const posts = await listPosts(account.id, { status: "SCHEDULED" });
    expect(posts).toHaveLength(1);
    expect(posts[0].status).toBe("SCHEDULED");
  });
});

describe("getOwnedPost", () => {
  it("throws NotFoundError for a post owned by a different account", async () => {
    const account = await createTestAccount();
    const other = await createTestAccount();
    const post = await createPost(other.id, validInput());
    await expect(getOwnedPost(account.id, post.id)).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe("updatePost", () => {
  it("rejects editing a PUBLISHED post", async () => {
    const account = await createTestAccount();
    const post = await createPost(account.id, validInput());
    await db.post.update({ where: { id: post.id }, data: { status: "PUBLISHED" } });

    await expect(updatePost(account.id, post.id, validInput())).rejects.toBeInstanceOf(ConflictError);
  });

  it("replaces mediaItems and clears failureReason/attemptCount", async () => {
    const account = await createTestAccount();
    const post = await createPost(account.id, validInput());
    await db.post.update({ where: { id: post.id }, data: { failureReason: "boom", attemptCount: 2 } });

    const updated = await updatePost(account.id, post.id, validInput({ caption: "updated" }));
    expect(updated.caption).toBe("updated");
    expect(updated.failureReason).toBeNull();
    expect(updated.attemptCount).toBe(0);
  });
});

describe("deletePost", () => {
  it("rejects deleting a PUBLISHING post", async () => {
    const account = await createTestAccount();
    const post = await createPost(account.id, validInput());
    await db.post.update({ where: { id: post.id }, data: { status: "PUBLISHING" } });

    await expect(deletePost(account.id, post.id)).rejects.toBeInstanceOf(ConflictError);
  });

  it("deletes a DRAFT post", async () => {
    const account = await createTestAccount();
    const post = await createPost(account.id, validInput());
    await deletePost(account.id, post.id);

    const found = await db.post.findUnique({ where: { id: post.id } });
    expect(found).toBeNull();
  });
});
