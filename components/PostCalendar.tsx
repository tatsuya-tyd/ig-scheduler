"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import PostListItem, { type PostSummary } from "./PostListItem";

type ViewMode = "list" | "calendar";

function dateKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function postDate(post: PostSummary): Date {
  return new Date(post.scheduledAt ?? post.publishedAt ?? Date.now());
}

function startOfMonth(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

function buildMonthGrid(monthCursor: Date): (Date | null)[] {
  const first = startOfMonth(monthCursor);
  const firstWeekday = first.getDay(); // 0=Sun
  const daysInMonth = new Date(monthCursor.getFullYear(), monthCursor.getMonth() + 1, 0).getDate();

  const cells: (Date | null)[] = [];
  for (let i = 0; i < firstWeekday; i++) cells.push(null);
  for (let day = 1; day <= daysInMonth; day++) {
    cells.push(new Date(monthCursor.getFullYear(), monthCursor.getMonth(), day));
  }
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

const WEEKDAY_LABELS = ["日", "月", "火", "水", "木", "金", "土"];

export default function PostCalendar({ initialPosts }: { initialPosts: PostSummary[] }) {
  const [posts, setPosts] = useState<PostSummary[]>(initialPosts);
  const [view, setView] = useState<ViewMode>("list");
  const [monthCursor, setMonthCursor] = useState<Date>(() => startOfMonth(new Date()));
  const [selectedDay, setSelectedDay] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const res = await fetch("/api/posts");
    if (res.ok) {
      const body = await res.json();
      setPosts(body.posts);
    }
  }, []);

  useEffect(() => {
    const interval = setInterval(refresh, 15000);
    return () => clearInterval(interval);
  }, [refresh]);

  function handleDeleted(id: string) {
    setPosts((prev) => prev.filter((p) => p.id !== id));
  }

  const postsByDay = useMemo(() => {
    const map = new Map<string, PostSummary[]>();
    for (const post of posts) {
      const key = dateKey(postDate(post));
      const list = map.get(key) ?? [];
      list.push(post);
      map.set(key, list);
    }
    return map;
  }, [posts]);

  const grid = useMemo(() => buildMonthGrid(monthCursor), [monthCursor]);

  const visiblePosts = selectedDay
    ? posts.filter((p) => dateKey(postDate(p)) === selectedDay)
    : posts;

  return (
    <div className="flex flex-col gap-4 p-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex rounded-lg bg-gray-100 p-1 text-sm">
          <button
            onClick={() => setView("list")}
            className={`rounded-md px-3 py-1.5 font-medium ${view === "list" ? "bg-white shadow" : "text-gray-500"}`}
          >
            リスト
          </button>
          <button
            onClick={() => setView("calendar")}
            className={`rounded-md px-3 py-1.5 font-medium ${view === "calendar" ? "bg-white shadow" : "text-gray-500"}`}
          >
            カレンダー
          </button>
        </div>
        <a
          href="/posts/new"
          className="min-h-[44px] rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white flex items-center"
        >
          + 新規投稿
        </a>
      </div>

      {view === "calendar" && (
        <div>
          <div className="mb-2 flex items-center justify-between">
            <button
              className="min-h-[44px] min-w-[44px] text-gray-500"
              onClick={() => setMonthCursor(new Date(monthCursor.getFullYear(), monthCursor.getMonth() - 1, 1))}
            >
              ◀
            </button>
            <p className="text-sm font-medium">
              {monthCursor.getFullYear()}年 {monthCursor.getMonth() + 1}月
            </p>
            <button
              className="min-h-[44px] min-w-[44px] text-gray-500"
              onClick={() => setMonthCursor(new Date(monthCursor.getFullYear(), monthCursor.getMonth() + 1, 1))}
            >
              ▶
            </button>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-xs text-gray-400">
            {WEEKDAY_LABELS.map((w) => (
              <div key={w}>{w}</div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {grid.map((d, i) => {
              const key = d ? dateKey(d) : `empty-${i}`;
              const dayPosts = d ? postsByDay.get(dateKey(d)) ?? [] : [];
              const isSelected = d && selectedDay === dateKey(d);
              return (
                <button
                  key={key}
                  disabled={!d}
                  onClick={() => d && setSelectedDay(isSelected ? null : dateKey(d))}
                  className={`flex min-h-[44px] flex-col items-center justify-center rounded-lg text-xs ${
                    !d ? "" : isSelected ? "bg-brand text-white" : "hover:bg-gray-100"
                  }`}
                >
                  {d && <span>{d.getDate()}</span>}
                  {dayPosts.length > 0 && (
                    <span className={`mt-0.5 h-1.5 w-1.5 rounded-full ${isSelected ? "bg-white" : "bg-blue-500"}`} />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="flex flex-col gap-2">
        {selectedDay && (
          <div className="flex items-center justify-between text-xs text-gray-500">
            <span>{selectedDay} の投稿</span>
            <button onClick={() => setSelectedDay(null)} className="underline">
              すべて表示
            </button>
          </div>
        )}
        {visiblePosts.length === 0 && (
          <p className="py-8 text-center text-sm text-gray-400">投稿がありません</p>
        )}
        {visiblePosts.map((post) => (
          <PostListItem key={post.id} post={post} onDeleted={handleDeleted} />
        ))}
      </div>
    </div>
  );
}
