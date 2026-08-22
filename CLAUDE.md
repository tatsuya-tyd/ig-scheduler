# CLAUDE.md

このファイルは、このリポジトリで作業するClaude Codeへのガイダンスです。

## プロジェクト概要

IG Scheduler — Instagram Business/Creatorアカウント向けの投稿スケジューリングPWA。Next.js 14 (App Router) + TypeScript + Prisma/SQLite。ユーザー(初めてのアプリ開発)の個人プロジェクト。詳細は README.md を参照。

## PM運用ルール(進行管理エージェント向け)

このプロジェクトは定期実行される進行管理エージェント(`schedule` skillのクラウドルーティン)による自律的な進行対象です。実行時は以下のフローに従ってください。

1. `TODO.md` を読む。
2. 「確認待ちキュー」を確認し、`APPROVED` が記入された項目があれば最優先で着手する。
3. なければ「未着手」の `[autonomous]` タグ付きタスクを優先順位順に**1件だけ**選ぶ。該当タスクが無ければ、何もせず「今回は着手なし」の旨だけ報告して終了する。
4. 実装する。
5. `npm run lint` と `npm run test` を実行し、両方成功することを確認する。
6. 成功した場合: `[pm-agent] <内容>` というprefixでコミットし、`TODO.md` の該当タスクを「完了」セクションへ移動する(直近10件のみ保持、それ以前は `git log` を参照する運用とし削除して良い)。
7. 失敗した場合: 変更を破棄し(`git checkout -- .` 等)、`TODO.md` に失敗理由と申し送りメモを残す。コミットはしない。
8. 作業中に新たな「要確認」判断が必要な発見があれば、`TODO.md` の「確認待ちキュー」に追記する(実行はしない)。
9. 1回の実行で扱うプロジェクトは1つ、タスクは1件が原則。
10. 大きなファイルの要約や広い調査が必要な場合は `tools/gemini-delegate/`(Gemini無料枠、トークン節約用)を使ってよい。使い方・使いどころは `.claude/skills/delegate-to-gemini/SKILL.md` を参照。未設定/エラー時はClaude自身で作業を続ける。

## 自律実行可 vs 要確認

**自律実行可**(確認不要でそのまま進めてよい):
- コード実装、lint修正、vitestテスト追加
- ローカルDBのseed/migrate
- `mcp__ig-scheduler__ig_*` ツールによるローカルDB上の下書き投稿データ操作(実際にInstagramへ投稿されるものではない)
- README/TODO.md/CLAUDE.mdの更新
- ローカルの `git commit`

**自律実行可(追加)**:
- `git push`(リモートは `https://github.com/tatsuya-tyd/ig-scheduler` のプライベートリポジトリ。クラウドルーティンは使い捨て環境のため、pushしないとコミットが失われる。これは第三者への公開ではなく自分の手元リポジトリへの反映)

**要確認**(コード変更・コマンド実行はせず、`TODO.md`の確認待ちキューに提案を残すだけに留める):
- 本番デプロイの実行(VPS/Railway/Render/Fly.io等)
- Next.js 14→16など破壊的な依存アップグレードの実適用(調査・計画作成までは可)
- Meta Developerアプリ設定に関わる操作(そもそもユーザーの手動作業)
- `/app/api/cron/publish` や本番シークレット(`CRON_SECRET`等)に関わる変更
- 実際のInstagram投稿につながりうる操作全般

## 開発コマンド

- `npm run dev` — 開発サーバー起動
- `npm run build` — ビルド
- `npm run lint` — lint
- `npm run test` — vitest実行
- `npm run seed` — デモデータ投入
