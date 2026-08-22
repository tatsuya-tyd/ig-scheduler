#!/usr/bin/env node
// Delegate an open-ended question (research, brainstorming expansion,
// aggregation) to Gemini instead of spending Claude's own tokens on it.
//
// Usage:
//   node tools/gemini-delegate/ask-gemini.mjs "<prompt>" [--file <path>]...
//
// Any --file contents are appended to the prompt as extra context.

import { readFileSync } from "node:fs";
import { askGemini } from "./geminiClient.mjs";

function parseArgs(argv) {
  const files = [];
  let prompt = null;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--file") {
      files.push(argv[++i]);
    } else if (prompt === null) {
      prompt = argv[i];
    }
  }
  return { prompt, files };
}

async function main() {
  const { prompt, files } = parseArgs(process.argv.slice(2));
  if (!prompt) {
    console.error('使い方: node ask-gemini.mjs "<prompt>" [--file <path>]...');
    process.exit(1);
  }

  const sections = [prompt];
  for (const filePath of files) {
    const content = readFileSync(filePath, "utf8");
    sections.push(`--- ${filePath} ---\n${content}`);
  }

  try {
    const answer = await askGemini(sections.join("\n\n"));
    console.log(answer);
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }
}

main();
