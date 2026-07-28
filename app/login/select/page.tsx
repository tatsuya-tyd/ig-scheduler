import { redirect } from "next/navigation";
import { getPendingConnection } from "@/lib/auth/session";

export default async function SelectAccountPage() {
  const pending = await getPendingConnection();
  if (!pending) {
    redirect("/login?error=session_expired");
  }

  return (
    <main className="flex min-h-screen flex-col gap-4 p-6">
      <div>
        <h1 className="text-xl font-bold text-gray-900">連携するアカウントを選択</h1>
        <p className="mt-1 text-sm text-gray-500">
          複数のFacebookページにInstagramアカウントが連携されています。使用するアカウントを選んでください。
        </p>
      </div>

      <form action="/api/auth/facebook/select" method="POST" className="flex flex-col gap-2">
        {pending!.candidates.map((c) => (
          <label
            key={c.igUserId}
            className="flex min-h-[44px] items-center gap-3 rounded-lg border border-gray-200 p-3 text-sm"
          >
            <input type="radio" name="igUserId" value={c.igUserId} className="h-5 w-5" required />
            <span>
              <span className="block font-medium text-gray-900">@{c.igUsername}</span>
              <span className="block text-xs text-gray-400">{c.pageName}</span>
            </span>
          </label>
        ))}
        <button
          type="submit"
          className="mt-2 min-h-[44px] rounded-lg bg-brand py-3 text-sm font-medium text-white"
        >
          このアカウントで接続する
        </button>
      </form>
    </main>
  );
}
