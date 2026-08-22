#!/usr/bin/env node
// Have Gemini condense a large file so Claude doesn't have to spend its
// own context/tokens reading the raw content first.
//
// Usage:
//   node tools/gemini-delegate/summarize-file.mjs <path> [--focus "..."] [--max-chars N]

import { readFileSync } from "node:fs";
import { askGemini } from "./geminiClient.mjs";

function parseArgs(argv) {
  let filePath = null;
  let focus = null;
  let maxChars = 20000;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--focus") {
      focus = argv[++i];
    } else if (argv[i] === "--max-chars") {
      maxChars = Number(argv[++i]);
    } else if (filePath === null) {
      filePath = argv[i];
    }
  }
  return { filePath, focus, maxChars };
}

async function main() {
  const { filePath, focus, maxChars } = parseArgs(process.argv.slice(2));
  if (!filePath) {
    console.error('使い方: node summarize-file.mjs <path> [--focus "..."] [--max-chars N]');
    process.exit(1);
  }

  const content = readFileSync(filePath, "utf8");
  const truncated = content.length > maxChars ? content.slice(0, maxChars) : content;
  const truncatedNote = content.length > maxChars ? `\n\n(ファイルはこの${maxChars}文字までに切り詰められています)` : "";

  const prompt = [
    "以下のファイルの内容を、元のファイルを読まなくても要点が把握できるように日本語で要約してください。",
    "重要な固有名詞・数値・関数名/設定キー名は省略せず残してください。",
    focus ? `特に次の観点を重視してください: ${focus}` : null,
    `--- ${filePath} ---`,
    truncated + truncatedNote,
  ]
    .filter(Boolean)
    .join("\n\n");

  try {
    const summary = await askGemini(prompt);
    console.log(summary);
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }
}

main();
