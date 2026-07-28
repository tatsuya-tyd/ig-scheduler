# IG Scheduler

Instagramビジネス/クリエイターアカウント向けの投稿予約・下書き管理アプリ。iPhoneのSafariで使うWebアプリで、ホーム画面に追加してPWAとして利用できます。

自動いいね・自動フォローなどの規約違反リスクが高い自動化機能は含まれていません。Instagram公式のGraph APIを使い、投稿の予約と自動公開のみを行います。

## 機能

- 画像/動画/カルーセルの下書き作成・編集・削除
- 日時指定での予約投稿(バックグラウンドスケジューラが自動公開)
- カレンダー/リスト表示での投稿管理
- Facebookページ経由でのInstagramビジネスアカウント連携
- アクセストークンの自動更新(期限切れ前に自動でリフレッシュ)

## GUIランチャーで使う(推奨)

ターミナルを使わずに、ダブルクリックだけでセットアップ・起動・停止ができるデスクトップアプリを`launcher/`に用意しています。「インストール」「データベース準備」「Instagram連携設定」「起動/停止」がすべてボタン操作で行え、起動すると本体アプリの画面が別ウィンドウで開きます。

- ビルド済みの`.app`をお持ちの場合は、そのままダブルクリックしてください。初回起動時にmacOSの確認ダイアログが出た場合は、右クリック(またはControlキー+クリック)→「開く」を選んでください。
- 自分でビルドする場合は以下を実行してください(この工程だけはターミナルが必要です)。

```bash
cd launcher
npm install
npm run dist
```

`launcher/dist/mac-arm64/IG Scheduler.app` が生成されます。お好みの場所(Desktopやアプリケーションフォルダ)にコピーしてご利用ください。

このランチャー自体の詳しい仕組みは `launcher/` 内のコードを参照してください。以下は、ランチャーを使わず直接ターミナルで操作したい場合(上級者向け)の手順です。

## 技術スタック

Next.js 14 (App Router) + TypeScript + Prisma(SQLite) + node-cron + Tailwind CSS。フロントエンド・API・スケジューラを1つのプロセスで動かすフルスタック構成です。

## セットアップ(CLIで直接操作する場合・上級者向け)

### 1. 依存関係のインストール

```bash
npm install
```

### 2. Meta Developerアプリの作成(必須・手動作業)

Instagram Graph APIを使うには、Meta(Facebook)の開発者アプリが必要です。これは自動化できないため、以下を手動で行ってください。

1. https://developers.facebook.com でアプリを作成(種別: Business)
2. アプリに **Instagram Graph API** と **Facebook Login** プロダクトを追加
3. 「有効なOAuthリダイレクトURI」に `.env.local` の `META_REDIRECT_URI` と同じURLを登録(本番/検証はHTTPS必須。ローカル検証時はngrok等のトンネルを利用)
4. 自分のFacebookアカウントをそのアプリのAdmin/Developer/Testerとして追加(開発モードのままでも自分のアカウントでの利用ならApp Reviewは不要)
5. 対象のInstagramアカウントをビジネス/クリエイターアカウントに変換し、Facebookページに連携
6. App IDとApp Secretを控える

### 3. 環境変数の設定

```bash
cp .env.local.example .env.local
```

`.env.local` を編集し、`META_APP_ID` / `META_APP_SECRET` / `META_REDIRECT_URI` を設定してください。

**注意**: Next.jsアプリ自体は `.env.local` を自動で読み込みますが、`prisma migrate` などのPrisma CLIコマンドは `.env` のみを読み込みます。マイグレーションを実行する前に、同じ内容を `.env` にもコピーしてください(`cp .env.local .env`)。`.env` は `.gitignore` 済みです。

トークン暗号化キーとセッションシークレットは以下で生成できます。

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

`TOKEN_ENCRYPTION_KEY` に設定してください。`SESSION_SECRET` と `CRON_SECRET` も適当なランダム文字列に変更してください。

`PUBLIC_BASE_URL` はInstagramのサーバーがメディアを取得できる公開HTTPS URLである必要があります。`localhost` では実際の投稿公開はできません(UIの動作確認自体はlocalhostで可能です)。

### 4. データベースのマイグレーション

```bash
cp .env.local .env   # Prisma CLI用
npx prisma migrate dev --name init
```

### 5. 開発サーバーの起動

```bash
npm run dev
```

`http://localhost:3000` で起動します。バックグラウンドスケジューラは起動時に自動で立ち上がります(毎分、予約投稿の公開チェックを実行)。

### 6. (任意) ダミーデータでUI確認

実際のOAuth連携なしにUIを確認したい場合:

```bash
npm run seed
```

ダミーアカウント・ダミー投稿が作成されます。ダミーアカウントは実トークンを持たないため、実際のInstagram投稿はできません(スケジューラは失敗として処理します)。

## テスト

```bash
npm test
```

Graph APIをモックしたスケジューラ/publisher層のユニットテストを実行します(実アカウント不要)。

## MCP経由での操作(Claude Code / Claude Desktopなど)

このアプリ自体をMCP(Model Context Protocol)サーバーとして公開しており、Claudeから自然言語で投稿の下書き作成・予約・編集・削除ができます。`mcp-server/` 配下がサーバー本体で、`lib/posts/service.ts` の投稿CRUDロジックをWeb UIのAPIルートと共有しています。

### セットアップ

1. 依存関係のインストール(`npm install`)と、Web UI側のセットアップ(`.env.local` の作成、`npx prisma migrate dev`)を先に済ませてください。MCPサーバーはWeb UIと同じ`prisma/dev.db`・`.env.local`を読みます。
2. プロジェクトルートの `.mcp.json` を、Claude Code/Claude Desktopに読み込ませます(Claude Codeはこのリポジトリを開くだけで自動検出します)。

```json
{
  "mcpServers": {
    "ig-scheduler": {
      "command": "npx",
      "args": ["tsx", "mcp-server/index.ts"],
      "cwd": "/path/to/ig-scheduler"
    }
  }
}
```

`cwd` は必ず本リポジトリの絶対パスにしてください。アップロード済みメディアの保存先(`MEDIA_UPLOAD_DIR`)がカレントディレクトリ基準で解決されるため、`cwd`がずれるとファイル削除等の挙動が正しく動きません。

3. Claude Desktopの場合は `~/Library/Application Support/Claude/claude_desktop_config.json` に同じ形式で登録してください。

### 提供ツール

| ツール名 | できること |
|---|---|
| `ig_list_posts` | 投稿一覧の取得(status/期間で絞り込み) |
| `ig_get_post` | 投稿1件の詳細取得 |
| `ig_create_post` | 下書き/予約投稿の新規作成 |
| `ig_update_post` | 投稿の更新(全項目置換。DRAFT/SCHEDULED/FAILEDのみ編集可) |
| `ig_delete_post` | 投稿の削除(PUBLISHING中は不可) |
| `ig_get_account_status` | 接続中Instagramアカウントの状態確認 |

### 制約・注意点

- **画像/動画のアップロードはできません**。`mediaItems` には既に公開済みのHTTPS URL(`publicUrl`)を渡す必要があります。事前にWeb UIやその他の手段でメディアをアップロードしておいてください。
- `scheduledAt` は `Z` 終端のUTC ISO8601文字列のみ受け付けます(例: `2026-07-29T00:00:00.000Z`)。「明日9時」のようにJSTで依頼すると、Claude側で9時間引く変換が必要です。
- MCPサーバーはシングルアカウント運用を前提とし、DB上で最初に作成されたInstagramアカウント(`IgAccount`)に対して操作します。複数アカウントを連携している場合の切り替えには対応していません。
- 実際にInstagramへ即時公開するツールはありません。バックグラウンドスケジューラ(毎分tick)が`scheduledAt`到来時に自動公開する既存の仕組みをそのまま使うため、「今すぐ投稿」したい場合は数分後の`scheduledAt`を指定してください。
- 動作確認には [MCP Inspector](https://github.com/modelcontextprotocol/inspector) が使えます: `npm run mcp:inspect`

## 既知の課題

- `npm audit` でNext.js 14系に起因する既知の脆弱性(Server Actions/rewrites関連のDoS・SSRF等)が報告されます。本アプリはServer Actions・rewritesを使用していないため実害は限定的と考えられますが、修正にはNext.js 16へのメジャーアップグレード(Cookies APIの非同期化などの破壊的変更を含む)が必要です。インターネットに公開する場合は `npm audit` の内容を確認し、アップグレードを検討してください。

## 本番デプロイに関する注意

- 常駐プロセス(スケジューラ)と永続ディスク(アップロードメディア)が必要なため、Vercelのようなサーバーレス環境より、VPS/Railway/Render/Fly.ioなど常時起動可能なホストを推奨します。
- `PUBLIC_BASE_URL` は実際のHTTPSドメインに設定してください。
- `CRON_SECRET` を設定した上で `/api/cron/publish` を外部cronからも叩けるようにしておくと、プロセス再起動時のフォールバックになります。
