import type { MediaItem, Post } from "@prisma/client";

type PostWithMedia = Post & { mediaItems: MediaItem[] };

function formatMediaItems(items: MediaItem[]): string {
  if (items.length === 0) return "  (メディアなし)";
  return items
    .slice()
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((m) => `  - ${m.mimeType} ${m.publicUrl}`)
    .join("\n");
}

export function formatPostSummary(post: PostWithMedia): string {
  const when = post.scheduledAt ? post.scheduledAt.toISOString() : "(未予約)";
  const caption = post.caption.length > 40 ? `${post.caption.slice(0, 40)}...` : post.caption;
  return `[${post.status}] ${post.id} — ${when} — "${caption}"`;
}

export function formatPostDetail(post: PostWithMedia): string {
  const lines = [
    `id: ${post.id}`,
    `status: ${post.status}`,
    `mediaType: ${post.mediaType}`,
    `scheduledAt: ${post.scheduledAt ? post.scheduledAt.toISOString() : "(未予約)"}`,
    `publishedAt: ${post.publishedAt ? post.publishedAt.toISOString() : "(未公開)"}`,
    `caption: ${post.caption}`,
    "mediaItems:",
    formatMediaItems(post.mediaItems),
  ];
  if (post.failureReason) lines.push(`failureReason: ${post.failureReason}`);
  return lines.join("\n");
}

export function formatPostList(posts: PostWithMedia[]): string {
  if (posts.length === 0) return "投稿はありません。";
  return posts.map(formatPostSummary).join("\n");
}
