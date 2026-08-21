# TODO (Project: IG Scheduler)
<!-- PM-AGENT-MANAGED: 進行管理エージェントが定期的に読み書きします。フォーマットは維持してください。 -->

## 進行中 (In Progress)

(なし)

## 未着手 (Backlog) — 優先順

- [ ] (ID: IG-001) [needs-confirmation:deploy] Next.js 14→16へのメジャーアップグレード
      - `npm audit` でNext.js 14系の既知脆弱性(Server Actions/rewrites関連)が報告されている。本アプリはServer Actions/rewrites未使用のため実害は限定的だが、修正にはCookies APIの非同期化など破壊的変更を伴うNext 16化が必要。
      - 提起日: 2026-07-28
- [ ] (ID: IG-003) [needs-confirmation:deploy] 本番デプロイ手順のドキュメント化・実施
      - README「本番デプロイに関する注意」の通り、常駐プロセス前提のためVercel非推奨。VPS/Railway/Render/Fly.io等への実デプロイは要確認。

## 完了 (Done, 直近10件のみ)

- [x] (ID: IG-004) [autonomous] app/api配下の残りroute handlerのテスト追加 (2026-08-21)
      - app/api/auth/logout, app/api/dev/login, app/api/media/upload, app/api/auth/facebook(開始/callback/select) の各route handlerに対するテストを追加(tests/logoutRoute.test.ts, devLoginRoute.test.ts, mediaUploadRoute.test.ts, facebookAuthRoute.test.ts、計19件)。認証ガード・エラー分岐・リダイレクト先を検証。
      - app/api/cron/publish は本番シークレット(CRON_SECRET)関連のため対象外とし、確認待ちキューに追記した。
      - 前回実行(IG-002)のコミットが detached HEAD 上に作成されmainブランチに未反映だったため、まずmainへfast-forwardして同期を取ってから着手した。
- [x] (ID: IG-002) [autonomous] vitestのカバレッジ未対応領域の洗い出しとテスト追加 (2026-08-20)
      - app/api/posts/route.ts と app/api/posts/[id]/route.ts に対する route handler テスト(認証ガード・ステータスコード・エラーマッピング)を tests/postsRoute.test.ts に追加(18件)。
      - 前提として `npm run lint` が eslint 未設定のため対話プロンプトで停止していた問題を発見。eslint / eslint-config-next@^14.2.35 を devDependencies に追加し、.eslintrc.json (`next/core-web-vitals`) を新設して lint を実行可能にした(既存コードはlintエラーなし)。
      - 残りのroute handler(media/upload, auth/facebook系, auth/logout, dev/login, cron/publish)は IG-004 として積み残し。

## 確認待ちキュー (Needs User Confirmation)

- (ID: IG-005) [needs-confirmation] app/api/cron/publish のテスト追加
      - IG-004の残り。CRON_SECRET等の本番シークレットに関わるハンドラのため、着手前にユーザー確認が必要と判断。テスト自体は既存route(GET/POST等)のシークレット検証・レスポンス分岐をモックベースで検証するだけで実際の投稿処理には影響しない想定だが、対象がCLAUDE.mdの「要確認」項目に明記されているため提案のみに留める。
      - 提起日: 2026-08-21

## 対象外 (Out of Scope / Blocked)

- Instagram実投稿の有効化: `META_APP_ID` / `META_APP_SECRET` が `.env.local` 上でまだplaceholderのまま。Meta Developerアプリ作成(ユーザーの手動作業)待ちのためエージェントは着手しない。
- POSE NOTE / 「特性を活かす」ドキュメンタリー企画: 別プロジェクト。ローカル実体なし(Artifactのみ)のためこのTODO.mdの対象外。
