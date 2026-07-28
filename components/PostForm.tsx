"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import MediaUploader, { type UploadedMediaItem } from "./MediaUploader";

export interface PostFormInitial {
  id?: string;
  caption: string;
  scheduledAt: string | null; // ISO
  mediaItems: UploadedMediaItem[];
}

function toLocalInputValue(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function PostForm({ initial }: { initial: PostFormInitial }) {
  const router = useRouter();
  const [caption, setCaption] = useState(initial.caption);
  const [mediaItems, setMediaItems] = useState<UploadedMediaItem[]>(initial.mediaItems);
  const [scheduleEnabled, setScheduleEnabled] = useState(Boolean(initial.scheduledAt));
  const [scheduledAtLocal, setScheduledAtLocal] = useState(toLocalInputValue(initial.scheduledAt));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isEdit = Boolean(initial.id);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (mediaItems.length === 0) {
      setError("画像または動画を1つ以上追加してください");
      return;
    }
    if (scheduleEnabled && !scheduledAtLocal) {
      setError("予約日時を入力してください");
      return;
    }

    const scheduledAtIso = scheduleEnabled && scheduledAtLocal ? new Date(scheduledAtLocal).toISOString() : null;

    setSubmitting(true);
    try {
      const payload = { caption, mediaItems, scheduledAt: scheduledAtIso };
      const res = await fetch(isEdit ? `/api/posts/${initial.id}` : "/api/posts", {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setError(typeof body.error === "string" ? body.error : "保存に失敗しました");
        return;
      }
      router.push("/calendar");
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5 p-4 pb-28">
      <div>
        <label className="mb-2 block text-sm font-medium text-gray-700">メディア</label>
        <MediaUploader value={mediaItems} onChange={setMediaItems} />
      </div>

      <div>
        <label htmlFor="caption" className="mb-2 block text-sm font-medium text-gray-700">
          キャプション
        </label>
        <textarea
          id="caption"
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
          maxLength={2200}
          rows={5}
          placeholder="キャプションを入力…"
          className="w-full rounded-lg border border-gray-300 p-3 text-sm"
        />
        <p className="mt-1 text-right text-xs text-gray-400">{caption.length}/2200</p>
      </div>

      <div>
        <label className="flex min-h-[44px] items-center gap-2 text-sm font-medium text-gray-700">
          <input
            type="checkbox"
            checked={scheduleEnabled}
            onChange={(e) => setScheduleEnabled(e.target.checked)}
            className="h-5 w-5"
          />
          日時を指定して予約する
        </label>
        {scheduleEnabled && (
          <input
            type="datetime-local"
            value={scheduledAtLocal}
            onChange={(e) => setScheduledAtLocal(e.target.value)}
            className="mt-2 w-full rounded-lg border border-gray-300 p-3 text-sm"
          />
        )}
        {!scheduleEnabled && <p className="mt-1 text-xs text-gray-400">未指定の場合は下書きとして保存されます</p>}
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <div className="fixed bottom-0 left-0 right-0 border-t border-gray-200 bg-white p-4 pb-safe-bottom">
        <button
          type="submit"
          disabled={submitting}
          className="min-h-[44px] w-full rounded-lg bg-brand py-3 text-sm font-medium text-white disabled:opacity-50"
        >
          {submitting ? "保存中…" : scheduleEnabled ? "予約する" : "下書き保存"}
        </button>
      </div>
    </form>
  );
}
