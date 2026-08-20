# TODO (Project: IG Scheduler)
<!-- PM-AGENT-MANAGED: 進行管理エージェントが定期的に読み書きします。フォーマットは維持してください。 -->

## 進行中 (In Progress)

(なし)

## 未着手 (Backlog) — 優先順

- [ ] (ID: IG-001) [needs-confirmation:deploy] Next.js 14→16へのメジャーアップグレード
      - `npm audit` でNext.js 14系の既知脆弱性(Server Actions/rewrites関連)が報告されている。本アプリはServer Actions/rewrites未使用のため実害は限定的だが、修正にはCookies APIの非同期化など破壊的変更を伴うNext 16化が必要。
      - 提起日: 2026-07-28
- [ ] (ID: IG-004) [autonomous] app/api配下の残りroute handlerのテスト追加
      - IG-002で app/api/posts/route.ts, app/api/posts/[id]/route.ts のテストを追加済み。残り: app/api/media/upload, app/api/cron/publish(※本番シークレット/CRON_SECRET関連なので着手前に「要確認」判断要), app/api/auth/facebook 配下(callback/select含む), app/api/auth/logout, app/api/dev/login。
- [ ] (ID: IG-003) [needs-confirmation:deploy] 本番デプロイ手順のドキュメント化・実施
      - README「本番デプロイに関する注意」の通り、常駐プロセス前提のためVercel非推奨。VPS/Railway/Render/Fly.io等への実デプロイは要確認。

## 完了 (Done, 直近10件のみ)

- [x] (ID: IG-002) [autonomous] vitestのカバレッジ未対応領域の洗い出しとテスト追加 (2026-08-20)
      - app/api/posts/route.ts と app/api/posts/[id]/route.ts に対する route handler テスト(認証ガード・ステータスコード・エラーマッピング)を tests/postsRoute.test.ts に追加(18件)。
      - 前提として `npm run lint` が eslint 未設定のため対話プロンプトで停止していた問題を発見。eslint / eslint-config-next@^14.2.35 を devDependencies に追加し、.eslintrc.json (`next/core-web-vitals`) を新設して lint を実行可能にした(既存コードはlintエラーなし)。
      - 残りのroute handler(media/upload, auth/facebook系, auth/logout, dev/login, cron/publish)は IG-004 として積み残し。

## 確認待ちキュー (Needs User Confirmation)

(なし)

## 対象外 (Out of Scope / Blocked)

- Instagram実投稿の有効化: `META_APP_ID` / `META_APP_SECRET` が `.env.local` 上でまだplaceholderのまま。Meta Developerアプリ作成(ユーザーの手動作業)待ちのためエージェントは着手しない。
- POSE NOTE / 「特性を活かす」ドキュメンタリー企画: 別プロジェクト。ローカル実体なし(Artifactのみ)のためこのTODO.mdの対象外。
