import { db } from "@/lib/db";
import { encryptToken } from "@/lib/auth/crypto";
import { createSession } from "@/lib/auth/session";

export interface FinalizeConnectionInput {
  fbUserId: string;
  userAccessToken: string;
  userTokenExpiresIn: number;
  pageId: string;
  pageName: string;
  pageAccessToken: string;
  igUserId: string;
  igUsername: string;
}

/** Encrypts tokens, upserts the IgAccount row, and starts a session for it. */
export async function finalizeConnection(input: FinalizeConnectionInput): Promise<string> {
  const now = Date.now();
  const userTokenExpiresAt = new Date(now + input.userTokenExpiresIn * 1000);
  // Page access tokens derived from a long-lived user token are themselves
  // long-lived; they don't carry their own expires_in, so track them
  // alongside the user token's expiry as a conservative estimate.
  const pageTokenExpiresAt = userTokenExpiresAt;

  const encUser = encryptToken(input.userAccessToken);
  const encPage = encryptToken(input.pageAccessToken);

  const account = await db.igAccount.upsert({
    where: { igUserId: input.igUserId },
    create: {
      fbUserId: input.fbUserId,
      fbPageId: input.pageId,
      fbPageName: input.pageName,
      igUserId: input.igUserId,
      igUsername: input.igUsername,
      encryptedUserToken: encUser.ciphertext,
      userTokenIv: encUser.iv,
      userTokenExpiresAt,
      encryptedPageToken: encPage.ciphertext,
      pageTokenIv: encPage.iv,
      pageTokenExpiresAt,
      needsReauth: false,
    },
    update: {
      fbUserId: input.fbUserId,
      fbPageId: input.pageId,
      fbPageName: input.pageName,
      igUsername: input.igUsername,
      encryptedUserToken: encUser.ciphertext,
      userTokenIv: encUser.iv,
      userTokenExpiresAt,
      encryptedPageToken: encPage.ciphertext,
      pageTokenIv: encPage.iv,
      pageTokenExpiresAt,
      needsReauth: false,
    },
  });

  await createSession({ igAccountId: account.id });
  return account.id;
}
