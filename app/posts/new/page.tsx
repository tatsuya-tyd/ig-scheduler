import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import PostForm from "@/components/PostForm";

export default async function NewPostPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  return (
    <main className="min-h-screen">
      <header className="border-b border-gray-200 p-4">
        <h1 className="text-lg font-bold text-gray-900">新規投稿</h1>
      </header>
      <PostForm initial={{ caption: "", scheduledAt: null, mediaItems: [] }} />
    </main>
  );
}
