interface AccountBannerProps {
  igUsername: string;
  needsReauth: boolean;
  pageTokenExpiresAt: string; // ISO string
}

export default function AccountBanner({ igUsername, needsReauth, pageTokenExpiresAt }: AccountBannerProps) {
  const daysLeft = Math.ceil((new Date(pageTokenExpiresAt).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
  const expiringSoon = !needsReauth && daysLeft <= 7;

  return (
    <div className="flex items-center justify-between gap-3 border-b border-gray-200 bg-white px-4 py-3">
      <div className="min-w-0">
        <p className="truncate text-sm font-medium text-gray-900">@{igUsername}</p>
        {needsReauth && (
          <p className="text-xs text-red-600">
            Instagramとの接続が切れています。
            <a href="/api/auth/facebook" className="ml-1 underline">
              再接続する
            </a>
          </p>
        )}
        {!needsReauth && expiringSoon && (
          <p className="text-xs text-amber-600">
            接続の有効期限まであと{Math.max(daysLeft, 0)}日です(自動更新されます)
          </p>
        )}
      </div>
      <form action="/api/auth/logout" method="POST">
        <button
          type="submit"
          className="shrink-0 rounded-lg px-3 py-2 text-xs font-medium text-gray-500 hover:bg-gray-100"
        >
          ログアウト
        </button>
      </form>
    </div>
  );
}
