const LABELS: Record<string, string> = {
  DRAFT: "下書き",
  SCHEDULED: "予約済み",
  PUBLISHING: "投稿中",
  PUBLISHED: "投稿済み",
  FAILED: "失敗",
};

const STYLES: Record<string, string> = {
  DRAFT: "bg-gray-200 text-gray-700",
  SCHEDULED: "bg-blue-100 text-blue-700",
  PUBLISHING: "bg-amber-100 text-amber-700",
  PUBLISHED: "bg-green-100 text-green-700",
  FAILED: "bg-red-100 text-red-700",
};

export default function StatusBadge({ status }: { status: string }) {
  const style = STYLES[status] ?? "bg-gray-200 text-gray-700";
  const label = LABELS[status] ?? status;
  return (
    <span className={`inline-block rounded-full px-2.5 py-1 text-xs font-medium ${style}`}>
      {label}
    </span>
  );
}
