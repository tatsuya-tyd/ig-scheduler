---
name: delegate-to-gemini
description: Delegate broad research, large-file summarization, or brainstorming expansion to Gemini's free tier instead of spending Claude's own tokens on it. Use before reading a large file/log directly, before a wide open-ended investigation, or as a divergent "壁打ち" pass ahead of writing a plan.
---

# Geminiへの調査・要約の委譲

このリポジトリには `tools/gemini-delegate/` という、GeminiのAPI(無料枠)を呼び出す小さなCLIツールが用意されている。目的は、Claude(Anthropic API)の調査・壁打ち・集計にかかるトークン消費を、Geminiに肩代わりさせて減らすこと。

## 使うべき場面

- **大きなファイル/ログを読む前**: 中身を全部Claudeのコンテキストに載せる代わりに、まずGeminiに要約させる
  ```
  node tools/gemini-delegate/summarize-file.mjs <path> [--focus "着目したい観点"]
  ```
- **プラン生成前の広い調査・集計**: 選択肢の洗い出し、既存資料のかき集めなど、発散フェーズの下調べ
  ```
  node tools/gemini-delegate/ask-gemini.mjs "<質問・調査依頼>" [--file <path>]...
  ```
- **結論を出す前の壁打ち**: Geminiにまず案を広げさせてから、Claudeがそれを踏まえて最終的な結論・プランを収束させる(Geminiの出力そのものを最終回答にしない)

## 使わない場面

- 正確性が必須の判断(コードの正誤、セキュリティ判断、ユーザーへの最終回答)はGeminiの出力をそのまま信用しない。必ずClaude自身が検証・裏取りしてから使う。同種のツール(caption-studioのローカルLLMフォールバック)でも分類タスクの誤答が実際に発生している。
- 機密情報(APIキー・トークン・個人情報)を含む可能性がある内容は渡さない。`tools/gemini-delegate/guard.mjs` が既知パターンを検出した場合は送信を拒否するが、これは最終防衛線であって過信しない。

## 前提条件

`tools/gemini-delegate/.env` に `GEMINI_API_KEY` が設定されている必要がある(`.env.example` 参照、取得先: https://aistudio.google.com/apikey の無料枠)。未設定の場合はエラーで即終了するので、その場合はGeminiに頼らずClaude自身でそのまま作業を続ける。

GeminiのAPIエラー(レート制限・無料枠上限など)が返った場合も、そのタスクはClaude自身で続行する — Anthropic API自体は呼び出さない(無料枠が無く従量課金になるため、このプロジェクトでは意図的に使わない方針)。

GPT(ChatGPT)は対象外。既存の運用どおり、ブラウザでの手動利用のまま変更しない。
