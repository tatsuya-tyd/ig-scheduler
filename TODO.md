# TODO (Project: IG Scheduler)
<!-- PM-AGENT-MANAGED: 進行管理エージェントが定期的に読み書きします。フォーマットは維持してください。 -->

## 進行中 (In Progress)

(なし)

## 未着手 (Backlog) — 優先順

- [ ] (ID: IG-001) [needs-confirmation:deploy] Next.js 14→16へのメジャーアップグレード
      - `npm audit` でNext.js 14系の既知脆弱性(Server Actions/rewrites関連)が報告されている。本アプリはServer Actions/rewrites未使用のため実害は限定的だが、修正にはCookies APIの非同期化など破壊的変更を伴うNext 16化が必要。
      - 提起日: 2026-07-28
- [ ] (ID: IG-002) [autonomous] vitestのカバレッジ未対応領域の洗い出しとテスト追加
      - 既存テストは tests/postSchema.test.ts, postService.test.ts, publisher.test.ts, retry.test.ts, scheduler.test.ts。app/api配下のroute handlerのテストカバレッジを確認し不足分を補う。
- [ ] (ID: IG-003) [needs-confirmation:deploy] 本番デプロイ手順のドキュメント化・実施
      - README「本番デプロイに関する注意」の通り、常駐プロセス前提のためVercel非推奨。VPS/Railway/Render/Fly.io等への実デプロイは要確認。

## 完了 (Done, 直近10件のみ)

(なし)

## 確認待ちキュー (Needs User Confirmation)

(なし)

## 対象外 (Out of Scope / Blocked)

- Instagram実投稿の有効化: `META_APP_ID` / `META_APP_SECRET` が `.env.local` 上でまだplaceholderのまま。Meta Developerアプリ作成(ユーザーの手動作業)待ちのためエージェントは着手しない。
- POSE NOTE / 「特性を活かす」ドキュメンタリー企画: 別プロジェクト。ローカル実体なし(Artifactのみ)のためこのTODO.mdの対象外。
