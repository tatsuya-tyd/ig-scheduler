const ERROR_MESSAGES: Record<string, string> = {
  invalid_state: "認証セッションの有効期限が切れました。もう一度お試しください。",
  no_instagram_account: "Instagramビジネス/クリエイターアカウントが連携されたFacebookページが見つかりませんでした。",
  session_expired: "選択セッションの有効期限が切れました。もう一度お試しください。",
  invalid_selection: "選択内容が正しくありません。もう一度お試しください。",
  no_seed_account: "テスト用データがまだありません。ターミナルで npm run seed を実行してから、もう一度お試しください。",
};

export default function LoginPage({ searchParams }: { searchParams: { error?: string } }) {
  const errorKey = searchParams.error;
  const errorMessage = errorKey ? ERROR_MESSAGES[errorKey] ?? decodeURIComponent(errorKey) : null;

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 p-6 text-center">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">IG Scheduler</h1>
        <p className="mt-2 text-sm text-gray-500">
          Instagramビジネス/クリエイターアカウントの投稿予約・下書き管理
        </p>
      </div>

      {errorMessage && (
        <p className="max-w-sm rounded-lg bg-red-50 p-3 text-sm text-red-700">{errorMessage}</p>
      )}

      <a
        href="/api/auth/facebook"
        className="min-h-[44px] rounded-lg bg-brand px-6 py-3 text-sm font-medium text-white"
      >
        Facebookでログインして接続
      </a>

      <p className="max-w-sm text-xs text-gray-400">
        接続にはFacebookページに連携されたInstagramビジネス/クリエイターアカウントが必要です。事前準備についてはREADMEをご確認ください。
      </p>

      {process.env.NODE_ENV !== "production" && (
        <form action="/api/dev/login" method="POST" className="mt-2 border-t border-dashed border-gray-200 pt-6">
          <p className="mb-2 text-xs text-gray-400">開発用(npm run seed 実行後に使えます)</p>
          <button
            type="submit"
            className="min-h-[44px] rounded-lg border border-gray-300 px-6 py-3 text-sm font-medium text-gray-700"
          >
            デモデータでログイン
          </button>
        </form>
      )}
    </main>
  );
}
