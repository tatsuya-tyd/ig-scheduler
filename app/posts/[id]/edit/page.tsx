import { redirect, notFound } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import PostForm from "@/components/PostForm";

export default async function EditPostPage({ params }: { params: { id: string } }) {
  const session = await getSession();
  if (!session) redirect("/login");

  const post = await db.post.findUnique({
    where: { id: params.id },
    include: { mediaItems: { orderBy: { sortOrder: "asc" } } },
  });
  if (!post || post.igAccountId !== session.igAccountId) notFound();
  if (post.status === "PUBLISHING" || post.status === "PUBLISHED") {
    redirect("/calendar");
  }

  return (
    <main className="min-h-screen">
      <header className="border-b border-gray-200 p-4">
        <h1 className="text-lg font-bold text-gray-900">投稿を編集</h1>
      </header>
      <PostForm
        initial={{
          id: post.id,
          caption: post.caption,
          scheduledAt: post.scheduledAt ? post.scheduledAt.toISOString() : null,
          mediaItems: post.mediaItems.map((m) => ({
            fileName: m.fileName,
            publicUrl: m.publicUrl,
            mimeType: m.mimeType,
            sizeBytes: m.sizeBytes,
            sortOrder: m.sortOrder,
          })),
        }}
      />
    </main>
  );
}
