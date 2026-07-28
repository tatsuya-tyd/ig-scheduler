/**
 * Seeds a dummy IgAccount + a handful of Posts so the UI (calendar, list,
 * edit form) can be exercised locally without going through real Facebook
 * OAuth. Run via `npm run seed`.
 */
import { config } from "dotenv";
import path from "path";
config({ path: path.resolve(__dirname, "../.env.local") });

import { db } from "../lib/db";
import { encryptToken } from "../lib/auth/crypto";

async function main() {
  if (!process.env.TOKEN_ENCRYPTION_KEY) {
    console.error(
      "TOKEN_ENCRYPTION_KEY is not set in .env.local. Generate one with:\n" +
        "  node -e \"console.log(require('crypto').randomBytes(32).toString('base64'))\"\n" +
        "and add it to .env.local before seeding.",
    );
    process.exit(1);
  }

  const dummyToken = encryptToken("dummy-token-for-local-ui-testing-only");
  const expiresAt = new Date(Date.now() + 60 * 24 * 60 * 60 * 1000);

  const account = await db.igAccount.upsert({
    where: { igUserId: "seed-ig-user-id" },
    create: {
      fbUserId: "seed-fb-user-id",
      fbPageId: "seed-fb-page-id",
      fbPageName: "Seed Demo Page",
      igUserId: "seed-ig-user-id",
      igUsername: "seed_demo_account",
      encryptedUserToken: dummyToken.ciphertext,
      userTokenIv: dummyToken.iv,
      userTokenExpiresAt: expiresAt,
      encryptedPageToken: dummyToken.ciphertext,
      pageTokenIv: dummyToken.iv,
      pageTokenExpiresAt: expiresAt,
    },
    update: {},
  });

  await db.post.deleteMany({ where: { igAccountId: account.id } });

  const placeholderImage = "https://picsum.photos/seed/ig-scheduler-1/800/800";

  await db.post.createMany({
    data: [
      {
        igAccountId: account.id,
        caption: "下書き: 新商品のお知らせ準備中です",
        mediaType: "IMAGE",
        status: "DRAFT",
      },
      {
        igAccountId: account.id,
        caption: "明日の朝に予約投稿されます",
        mediaType: "IMAGE",
        status: "SCHEDULED",
        scheduledAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
      {
        igAccountId: account.id,
        caption: "先週投稿した内容です",
        mediaType: "IMAGE",
        status: "PUBLISHED",
        publishedAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
        igMediaId: "seed-published-media-id",
      },
      {
        igAccountId: account.id,
        caption: "画像URLが無効で失敗した例",
        mediaType: "IMAGE",
        status: "FAILED",
        failureReason: "Invalid image URL",
        attemptCount: 3,
      },
    ],
  });

  const posts = await db.post.findMany({ where: { igAccountId: account.id } });
  for (const post of posts) {
    await db.mediaItem.create({
      data: {
        postId: post.id,
        fileName: "seed.jpg",
        publicUrl: placeholderImage,
        mimeType: "image/jpeg",
        sizeBytes: 123456,
        sortOrder: 0,
      },
    });
  }

  console.log(`Seeded IgAccount ${account.id} (@${account.igUsername}) with ${posts.length} posts.`);
  console.log("Note: this account uses a dummy access token — real Graph API publishing will fail for it.");
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
