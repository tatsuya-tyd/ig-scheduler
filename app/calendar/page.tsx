import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import AccountBanner from "@/components/AccountBanner";
import PostCalendar from "@/components/PostCalendar";

export const dynamic = "force-dynamic";

export default async function CalendarPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const account = await db.igAccount.findUnique({ where: { id: session.igAccountId } });
  if (!account) redirect("/login");

  const posts = await db.post.findMany({
    where: { igAccountId: account.id },
    include: { mediaItems: { orderBy: { sortOrder: "asc" } } },
    orderBy: [{ scheduledAt: "asc" }, { createdAt: "desc" }],
  });

  return (
    <main className="min-h-screen pb-6">
      <AccountBanner
        igUsername={account.igUsername}
        needsReauth={account.needsReauth}
        pageTokenExpiresAt={account.pageTokenExpiresAt.toISOString()}
      />
      <PostCalendar
        initialPosts={posts.map((p) => ({
          id: p.id,
          caption: p.caption,
          status: p.status,
          mediaType: p.mediaType,
          scheduledAt: p.scheduledAt ? p.scheduledAt.toISOString() : null,
          publishedAt: p.publishedAt ? p.publishedAt.toISOString() : null,
          failureReason: p.failureReason,
          mediaItems: p.mediaItems.map((m) => ({ publicUrl: m.publicUrl, mimeType: m.mimeType })),
        }))}
      />
    </main>
  );
}
