import { db } from "../lib/db";

export class NoAccountError extends Error {
  constructor() {
    super(
      "接続済みのInstagramアカウントがありません。先にWeb UI(http://localhost:3000)でFacebook連携を完了してください。",
    );
    this.name = "NoAccountError";
  }
}

export interface ActiveAccount {
  id: string;
  igUsername: string;
  needsReauth: boolean;
}

/**
 * IG Scheduler is single-account: there is no MCP-side session, so the
 * account is resolved the same way app/api/dev/login/route.ts does.
 */
export async function resolveActiveAccount(): Promise<ActiveAccount> {
  const account = await db.igAccount.findFirst({ orderBy: { createdAt: "asc" } });
  if (!account) throw new NoAccountError();
  return { id: account.id, igUsername: account.igUsername, needsReauth: account.needsReauth };
}
