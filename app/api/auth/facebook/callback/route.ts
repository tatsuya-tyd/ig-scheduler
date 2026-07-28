import { NextRequest, NextResponse } from "next/server";
import {
  exchangeCodeForToken,
  getLongLivedUserToken,
  getFacebookUserId,
  getFacebookPages,
} from "@/lib/auth/facebook";
import { discoverIgAccountForPage } from "@/lib/instagram/discoverAccount";
import { createGraphClient } from "@/lib/instagram/graphClient";
import {
  getOAuthState,
  clearOAuthState,
  setPendingConnection,
  type PendingConnectionCandidate,
} from "@/lib/auth/session";
import { finalizeConnection } from "@/lib/auth/connectAccount";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const code = searchParams.get("code");
  const state = searchParams.get("state");
  const oauthError = searchParams.get("error");

  const expectedState = getOAuthState();
  clearOAuthState();

  if (oauthError) {
    return NextResponse.redirect(new URL(`/login?error=${encodeURIComponent(oauthError)}`, req.url));
  }
  if (!code || !state || state !== expectedState) {
    return NextResponse.redirect(new URL("/login?error=invalid_state", req.url));
  }

  try {
    const shortLived = await exchangeCodeForToken(code);
    const longLived = await getLongLivedUserToken(shortLived.accessToken);
    const fbUserId = await getFacebookUserId(longLived.accessToken);
    const pages = await getFacebookPages(longLived.accessToken);

    const client = createGraphClient();
    const candidates: PendingConnectionCandidate[] = [];
    for (const page of pages) {
      const igAccount = await discoverIgAccountForPage(client, page.id, page.access_token);
      if (igAccount) {
        candidates.push({
          pageId: page.id,
          pageName: page.name,
          pageAccessToken: page.access_token,
          igUserId: igAccount.igUserId,
          igUsername: igAccount.igUsername,
        });
      }
    }

    if (candidates.length === 0) {
      return NextResponse.redirect(new URL("/login?error=no_instagram_account", req.url));
    }

    if (candidates.length === 1) {
      const candidate = candidates[0];
      await finalizeConnection({
        fbUserId,
        userAccessToken: longLived.accessToken,
        userTokenExpiresIn: longLived.expiresIn,
        pageId: candidate.pageId,
        pageName: candidate.pageName,
        pageAccessToken: candidate.pageAccessToken,
        igUserId: candidate.igUserId,
        igUsername: candidate.igUsername,
      });
      return NextResponse.redirect(new URL("/calendar", req.url));
    }

    // Multiple qualifying Pages — ask the user which one to connect.
    await setPendingConnection({
      fbUserId,
      userAccessToken: longLived.accessToken,
      userTokenExpiresIn: longLived.expiresIn,
      candidates,
    });
    return NextResponse.redirect(new URL("/login/select", req.url));
  } catch (err) {
    console.error("[auth/facebook/callback] failed", err);
    const message = err instanceof Error ? err.message : "unknown_error";
    return NextResponse.redirect(new URL(`/login?error=${encodeURIComponent(message)}`, req.url));
  }
}
