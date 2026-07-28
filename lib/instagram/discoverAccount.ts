import type { GraphClient } from "./graphClient";

export interface DiscoveredIgAccount {
  igUserId: string;
  igUsername: string;
}

/**
 * Given a Facebook Page id + that page's access token, look up the linked
 * Instagram Business/Creator account. Returns null if the page has no
 * Instagram account connected.
 */
export async function discoverIgAccountForPage(
  client: GraphClient,
  pageId: string,
  pageAccessToken: string,
): Promise<DiscoveredIgAccount | null> {
  const page = await client.get<{ instagram_business_account?: { id: string } }>(`/${pageId}`, {
    fields: "instagram_business_account",
    access_token: pageAccessToken,
  });

  const igUserId = page.instagram_business_account?.id;
  if (!igUserId) return null;

  const igAccount = await client.get<{ username: string }>(`/${igUserId}`, {
    fields: "username",
    access_token: pageAccessToken,
  });

  return { igUserId, igUsername: igAccount.username };
}
