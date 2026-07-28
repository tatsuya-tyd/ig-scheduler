"use client";

import Link from "next/link";
import { useState } from "react";
import StatusBadge from "./StatusBadge";

export interface PostSummary {
  id: string;
  caption: string;
  status: string;
  mediaType: string;
  scheduledAt: string | null;
  publishedAt: string | null;
  failureReason: string | null;
  mediaItems: { publicUrl: string; mimeType: string }[];
}

function formatDateTime(iso: string | null): string | null {
  if (!iso) return null;
  return new Date(iso).toLocaleString("ja-JP", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function PostListItem({
  post,
  onDeleted,
}: {
  post: PostSummary;
  onDeleted: (id: string) => void;
}) {
  const [deleting, setDeleting] = useState(false);
  const thumb = post.mediaItems[0];
  const editable = post.status === "DRAFT" || post.status === "SCHEDULED" || post.status === "FAILED";
  const scheduledLabel = formatDateTime(post.scheduledAt);
  const publishedLabel = formatDateTime(post.publishedAt);

  async function handleDelete() {
    if (!confirm("この投稿を削除しますか?")) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/posts/${post.id}`, { method: "DELETE" });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        alert(body.error || "削除に失敗しました");
        return;
      }
      onDeleted(post.id);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="flex gap-3 rounded-xl border border-gray-200 bg-white p-3">
      <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-gray-100">
        {thumb?.mimeType.startsWith("video/") ? (
          <div className="flex h-full w-full items-center justify-center text-xl">🎥</div>
        ) : thumb ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={thumb.publicUrl} alt="" className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-xl">📷</div>
        )}
      </div>

      <div className="min-w-0 flex-1">
        <div className="mb-1 flex items-center gap-2">
          <StatusBadge status={post.status} />
          {post.mediaItems.length > 1 && (
            <span className="text-xs text-gray-400">カルーセル {post.mediaItems.length}枚</span>
          )}
        </div>
        <p className="truncate text-sm text-gray-800">{post.caption || "(キャプションなし)"}</p>
        {scheduledLabel && post.status !== "PUBLISHED" && (
          <p className="text-xs text-gray-500">予約: {scheduledLabel}</p>
        )}
        {publishedLabel && post.status === "PUBLISHED" && (
          <p className="text-xs text-gray-500">投稿: {publishedLabel}</p>
        )}
        {post.status === "FAILED" && post.failureReason && (
          <p className="truncate text-xs text-red-600">{post.failureReason}</p>
        )}
      </div>

      <div className="flex shrink-0 flex-col items-end justify-between gap-1">
        {editable && (
          <Link
            href={`/posts/${post.id}/edit`}
            className="rounded-lg px-2 py-1 text-xs font-medium text-blue-600 hover:bg-blue-50"
          >
            編集
          </Link>
        )}
        {post.status !== "PUBLISHING" && (
          <button
            onClick={handleDelete}
            disabled={deleting}
            className="rounded-lg px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
          >
            削除
          </button>
        )}
      </div>
    </div>
  );
}
