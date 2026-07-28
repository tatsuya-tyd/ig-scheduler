import cron from "node-cron";
import { db } from "../db";
import { createGraphClient, type GraphClient } from "../instagram/graphClient";
import { publishPost, type PublishablePost } from "../instagram/publisher";
import { decryptToken, encryptToken } from "../auth/crypto";
import { getFacebookPages, getLongLivedUserToken } from "../auth/facebook";
import {
  classifyError,
  MAX_ATTEMPTS,
  RETRY_BACKOFF_MINUTES,
  PUBLISHING_STUCK_TIMEOUT_MS,
  TOKEN_REFRESH_LOOKAHEAD_MS,
} from "./retry";
import type { IgAccount, MediaItem, Post } from "@prisma/client";
import type { MediaType } from "../types";

let started = false;

/** Starts the in-process cron scheduler. Safe to call multiple times — only starts once. */
export function startScheduler(): void {
  if (started) return;
  started = true;

  reconcileStuckPosts().catch((err) => console.error("[scheduler] startup reconciliation failed", err));

  cron.schedule("* * * * *", () => {
    tick().catch((err) => console.error("[scheduler] tick failed", err));
  });

  cron.schedule("0 3 * * *", () => {
    checkTokenExpiry().catch((err) => console.error("[scheduler] token expiry check failed", err));
  });

  console.log("[scheduler] started (publish tick: every minute, token check: daily 03:00)");
}

type PostWithRelations = Post & { mediaItems: MediaItem[]; igAccount: IgAccount };

export async function findDuePosts(): Promise<PostWithRelations[]> {
  return db.post.findMany({
    where: { status: "SCHEDULED", scheduledAt: { lte: new Date() } },
    include: { mediaItems: true, igAccount: true },
    orderBy: { scheduledAt: "asc" },
  });
}

export async function tick(client: GraphClient = createGraphClient()): Promise<void> {
  const duePosts = await findDuePosts();
  // Sequential, not parallel, to avoid bursting the Graph API rate limits.
  for (const post of duePosts) {
    await processPost(post, client);
  }
}

export async function processPost(post: PostWithRelations, client: GraphClient): Promise<void> {
  const locked = await db.post.updateMany({
    where: { id: post.id, status: "SCHEDULED" },
    data: { status: "PUBLISHING" },
  });
  if (locked.count !== 1) return; // already claimed by a concurrent run

  const account = post.igAccount;

  if (account.pageTokenExpiresAt.getTime() <= Date.now()) {
    await db.post.update({
      where: { id: post.id },
      data: {
        status: "FAILED",
        failureReason: "Instagram access token expired — please reconnect the account",
      },
    });
    return;
  }

  try {
    const accessToken = decryptToken(account.encryptedPageToken, account.pageTokenIv);
    const publishable: PublishablePost = {
      id: post.id,
      caption: post.caption,
      mediaType: post.mediaType as MediaType,
      mediaItems: post.mediaItems.map((m) => ({
        publicUrl: m.publicUrl,
        mimeType: m.mimeType,
        sortOrder: m.sortOrder,
      })),
    };

    const result = await publishPost(client, account.igUserId, accessToken, publishable, {
      onContainerCreated: async (containerId) => {
        await db.post.update({ where: { id: post.id }, data: { igContainerId: containerId } });
      },
    });

    await db.post.update({
      where: { id: post.id },
      data: { status: "PUBLISHED", publishedAt: new Date(), igMediaId: result.igMediaId },
    });
  } catch (err) {
    await handleFailure(post.id, err);
  }
}

async function handleFailure(postId: string, err: unknown): Promise<void> {
  const classification = classifyError(err);
  const message = err instanceof Error ? err.message : String(err);

  const current = await db.post.findUnique({ where: { id: postId } });
  if (!current) return;

  const attemptCount = current.attemptCount + 1;

  if (classification === "retryable" && attemptCount < MAX_ATTEMPTS) {
    await db.post.update({
      where: { id: postId },
      data: {
        status: "SCHEDULED",
        attemptCount,
        failureReason: message,
        scheduledAt: new Date(Date.now() + RETRY_BACKOFF_MINUTES * 60_000),
      },
    });
  } else {
    await db.post.update({
      where: { id: postId },
      data: { status: "FAILED", attemptCount, failureReason: message },
    });
  }
}

/** Resets posts stuck in PUBLISHING (e.g. after a server crash mid-publish) back to SCHEDULED. */
export async function reconcileStuckPosts(): Promise<void> {
  const cutoff = new Date(Date.now() - PUBLISHING_STUCK_TIMEOUT_MS);
  await db.post.updateMany({
    where: { status: "PUBLISHING", updatedAt: { lt: cutoff } },
    data: { status: "SCHEDULED" },
  });
}

/** Silently refreshes page tokens nearing expiry using the stored long-lived user token. */
export async function checkTokenExpiry(): Promise<void> {
  const soon = new Date(Date.now() + TOKEN_REFRESH_LOOKAHEAD_MS);
  const accounts = await db.igAccount.findMany({
    where: { pageTokenExpiresAt: { lt: soon }, needsReauth: false },
  });

  for (const account of accounts) {
    try {
      if (account.userTokenExpiresAt.getTime() <= Date.now()) {
        await db.igAccount.update({ where: { id: account.id }, data: { needsReauth: true } });
        continue;
      }

      const userToken = decryptToken(account.encryptedUserToken, account.userTokenIv);
      const refreshedUser = await getLongLivedUserToken(userToken);
      const pages = await getFacebookPages(refreshedUser.accessToken);
      const page = pages.find((p) => p.id === account.fbPageId);

      if (!page) {
        await db.igAccount.update({ where: { id: account.id }, data: { needsReauth: true } });
        continue;
      }

      const encUser = encryptToken(refreshedUser.accessToken);
      const encPage = encryptToken(page.access_token);
      const expiresAt = new Date(Date.now() + refreshedUser.expiresIn * 1000);

      await db.igAccount.update({
        where: { id: account.id },
        data: {
          encryptedUserToken: encUser.ciphertext,
          userTokenIv: encUser.iv,
          userTokenExpiresAt: expiresAt,
          encryptedPageToken: encPage.ciphertext,
          pageTokenIv: encPage.iv,
          pageTokenExpiresAt: expiresAt,
          needsReauth: false,
        },
      });
    } catch (err) {
      console.error(`[scheduler] token refresh failed for account ${account.id}`, err);
      await db.igAccount.update({ where: { id: account.id }, data: { needsReauth: true } });
    }
  }
}
