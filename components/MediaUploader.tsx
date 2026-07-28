"use client";

import { useRef, useState } from "react";

export interface UploadedMediaItem {
  fileName: string;
  publicUrl: string;
  mimeType: string;
  sizeBytes: number;
  sortOrder: number;
}

export default function MediaUploader({
  value,
  onChange,
}: {
  value: UploadedMediaItem[];
  onChange: (items: UploadedMediaItem[]) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setError(null);
    setUploading(true);
    try {
      const uploaded: UploadedMediaItem[] = [];
      for (const file of Array.from(files)) {
        const formData = new FormData();
        formData.append("file", file);
        const res = await fetch("/api/media/upload", { method: "POST", body: formData });
        const body = await res.json();
        if (!res.ok) {
          setError(body.error || `${file.name} のアップロードに失敗しました`);
          continue;
        }
        uploaded.push({
          fileName: body.fileName,
          publicUrl: body.publicUrl,
          mimeType: body.mimeType,
          sizeBytes: body.sizeBytes,
          sortOrder: value.length + uploaded.length,
        });
      }
      onChange([...value, ...uploaded]);
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  function remove(index: number) {
    const next = value.filter((_, i) => i !== index).map((item, i) => ({ ...item, sortOrder: i }));
    onChange(next);
  }

  function move(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= value.length) return;
    const next = [...value];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next.map((item, i) => ({ ...item, sortOrder: i })));
  }

  return (
    <div>
      <div className="grid grid-cols-3 gap-2">
        {value.map((item, i) => (
          <div key={item.fileName} className="relative aspect-square overflow-hidden rounded-lg bg-gray-100">
            {item.mimeType.startsWith("video/") ? (
              <div className="flex h-full w-full items-center justify-center text-2xl">🎥</div>
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={item.publicUrl} alt="" className="h-full w-full object-cover" />
            )}
            <button
              type="button"
              onClick={() => remove(i)}
              className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-black/60 text-xs text-white"
              aria-label="削除"
            >
              ✕
            </button>
            {value.length > 1 && (
              <div className="absolute bottom-1 left-1 flex gap-1">
                <button
                  type="button"
                  onClick={() => move(i, -1)}
                  disabled={i === 0}
                  className="flex h-6 w-6 items-center justify-center rounded-full bg-black/60 text-xs text-white disabled:opacity-30"
                >
                  ←
                </button>
                <button
                  type="button"
                  onClick={() => move(i, 1)}
                  disabled={i === value.length - 1}
                  className="flex h-6 w-6 items-center justify-center rounded-full bg-black/60 text-xs text-white disabled:opacity-30"
                >
                  →
                </button>
              </div>
            )}
          </div>
        ))}

        {value.length < 10 && (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={uploading}
            className="flex aspect-square min-h-[44px] flex-col items-center justify-center rounded-lg border-2 border-dashed border-gray-300 text-xs text-gray-400 disabled:opacity-50"
          >
            {uploading ? "アップロード中…" : "＋ 追加"}
          </button>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,video/mp4,video/quicktime"
        multiple
        capture="environment"
        className="hidden"
        onChange={(e) => handleFiles(e.target.files)}
      />

      {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
      <p className="mt-2 text-xs text-gray-400">
        画像(JPEG/PNG)または動画(MP4/MOV)。2枚以上でカルーセル投稿になります(最大10枚)。
      </p>
    </div>
  );
}
