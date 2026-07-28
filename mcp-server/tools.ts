import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { postInputSchema } from "../lib/validation/postSchema";
import { listPosts, getOwnedPost, createPost, updatePost, deletePost } from "../lib/posts/service";
import { ValidationError, NotFoundError, ConflictError } from "../lib/posts/errors";
import { resolveActiveAccount, NoAccountError } from "./account";
import { formatPostDetail, formatPostList } from "./format";

const POST_STATUSES = ["DRAFT", "SCHEDULED", "PUBLISHING", "PUBLISHED", "FAILED"] as const;

function errorResult(err: unknown) {
  if (
    err instanceof ValidationError ||
    err instanceof NotFoundError ||
    err instanceof ConflictError ||
    err instanceof NoAccountError
  ) {
    const details = err instanceof ValidationError && err.details ? `\n${JSON.stringify(err.details)}` : "";
    return { content: [{ type: "text" as const, text: `${err.message}${details}` }], isError: true };
  }
  console.error("[ig-scheduler-mcp] unexpected error", err);
  return { content: [{ type: "text" as const, text: "予期しないエラーが発生しました。" }], isError: true };
}

const CREATE_POST_DESCRIPTION =
  "Instagram投稿を新規作成する(下書きまたは予約投稿)。scheduledAtを省略するとDRAFT、" +
  "未来の日時を指定するとSCHEDULEDになる。scheduledAtはZ終端のUTC ISO8601文字列のみ許可" +
  "(例: 2026-07-29T00:00:00.000Z)。日本時間(JST)で依頼された場合は9時間引いてUTCに変換してから渡すこと。" +
  "mediaItems.publicUrlは既にインターネット上に公開済みのHTTPS URLである必要があり、" +
  "このツール自体はファイルをアップロードしない。";

export function registerPostTools(server: McpServer): void {
  server.registerTool(
    "ig_list_posts",
    {
      title: "投稿一覧を取得",
      description: "接続中のInstagramアカウントの投稿を一覧取得する。status/from/toで絞り込み可能。",
      inputSchema: {
        status: z.enum(POST_STATUSES).optional().describe("この状態の投稿のみ返す"),
        from: z.string().datetime().optional().describe("この日時(Z終端UTC)以降のscheduledAt/createdAtを持つ投稿のみ返す"),
        to: z.string().datetime().optional().describe("この日時(Z終端UTC)以前のscheduledAt/createdAtを持つ投稿のみ返す"),
      },
    },
    async ({ status, from, to }) => {
      try {
        const account = await resolveActiveAccount();
        const posts = await listPosts(account.id, { status, from, to });
        return { content: [{ type: "text", text: formatPostList(posts) }] };
      } catch (err) {
        return errorResult(err);
      }
    },
  );

  server.registerTool(
    "ig_get_post",
    {
      title: "投稿の詳細を取得",
      description: "IDを指定して投稿1件の詳細を取得する。",
      inputSchema: { id: z.string().min(1) },
    },
    async ({ id }) => {
      try {
        const account = await resolveActiveAccount();
        const post = await getOwnedPost(account.id, id);
        return { content: [{ type: "text", text: formatPostDetail(post) }] };
      } catch (err) {
        return errorResult(err);
      }
    },
  );

  server.registerTool(
    "ig_create_post",
    {
      title: "投稿を新規作成(下書き/予約)",
      description: CREATE_POST_DESCRIPTION,
      inputSchema: postInputSchema.shape,
    },
    async (input) => {
      try {
        const account = await resolveActiveAccount();
        const post = await createPost(account.id, input);
        const warn = account.needsReauth
          ? "\n\n[警告] このアカウントは再連携が必要です。予約時刻になっても自動公開されません。"
          : "";
        return { content: [{ type: "text", text: formatPostDetail(post) + warn }] };
      } catch (err) {
        return errorResult(err);
      }
    },
  );

  server.registerTool(
    "ig_update_post",
    {
      title: "投稿を更新",
      description:
        "既存の投稿を更新する。全項目を置き換える(部分更新ではない)ため、変更しないフィールドも含めて" +
        "現在の値を渡すこと(先にig_get_postで取得するとよい)。DRAFT/SCHEDULED/FAILED状態の投稿のみ編集可能。",
      inputSchema: { id: z.string().min(1), ...postInputSchema.shape },
    },
    async ({ id, ...body }) => {
      try {
        const account = await resolveActiveAccount();
        const post = await updatePost(account.id, id, body);
        return { content: [{ type: "text", text: formatPostDetail(post) }] };
      } catch (err) {
        return errorResult(err);
      }
    },
  );

  server.registerTool(
    "ig_delete_post",
    {
      title: "投稿を削除",
      description: "投稿を削除する。公開処理中(PUBLISHING)の投稿は削除できない。",
      inputSchema: { id: z.string().min(1) },
    },
    async ({ id }) => {
      try {
        const account = await resolveActiveAccount();
        await deletePost(account.id, id);
        return { content: [{ type: "text", text: `投稿 ${id} を削除しました。` }] };
      } catch (err) {
        return errorResult(err);
      }
    },
  );

  server.registerTool(
    "ig_get_account_status",
    {
      title: "接続中アカウントの状態を取得",
      description: "接続されているInstagramアカウントのユーザー名・再連携要否を確認する。",
      inputSchema: {},
    },
    async () => {
      try {
        const account = await resolveActiveAccount();
        const text = account.needsReauth
          ? `@${account.igUsername} — 再連携が必要です(Web UIでFacebook連携をやり直してください)。`
          : `@${account.igUsername} — 連携済み。`;
        return { content: [{ type: "text", text }] };
      } catch (err) {
        return errorResult(err);
      }
    },
  );
}
