// Thin wrapper around the Gemini REST API (no SDK dependency), used to
// delegate research/summarization work away from Claude to save tokens.
// Pattern (env loading, error classification, Claude-fallback guidance)
// ported from pose-note/caption-studio/src/lib/geminiClient.js, which
// runs the same idea against the free tier only.
//
// Uses `undici`'s own fetch/ProxyAgent explicitly rather than the global
// fetch: Node's built-in fetch does not honor HTTPS_PROXY, which this
// sandboxed environment requires for all outbound HTTPS. On a machine
// with no HTTPS_PROXY set (e.g. the author's Mac), the proxy step is a
// no-op and this talks to Gemini directly.

import { fetch as undiciFetch, ProxyAgent } from "undici";
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { assertSafeToSend } from "./guard.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const KNOWN_CA_BUNDLE = "/root/.ccr/ca-bundle.crt";

function loadEnvFile() {
  const envPath = path.join(__dirname, ".env");
  if (!existsSync(envPath)) return;
  for (const line of readFileSync(envPath, "utf8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const value = trimmed.slice(eq + 1).trim();
    if (!(key in process.env)) process.env[key] = value;
  }
}
loadEnvFile();

let dispatcher;
function getDispatcher() {
  if (dispatcher !== undefined) return dispatcher;
  const proxyUrl = process.env.HTTPS_PROXY || process.env.https_proxy;
  if (!proxyUrl) {
    dispatcher = null;
    return dispatcher;
  }
  const options = { uri: proxyUrl };
  if (existsSync(KNOWN_CA_BUNDLE)) {
    const ca = readFileSync(KNOWN_CA_BUNDLE);
    options.requestTls = { ca };
    options.proxyTls = { ca };
  }
  dispatcher = new ProxyAgent(options);
  return dispatcher;
}

export function getGeminiModel() {
  return process.env.GEMINI_MODEL || "gemini-3.6-flash";
}

function requireApiKey() {
  const key = process.env.GEMINI_API_KEY;
  if (!key) {
    throw new Error(
      "GEMINI_API_KEY が設定されていません。tools/gemini-delegate/.env に設定してください(.env.example参照)。"
    );
  }
  return key;
}

// Free-tier quota limits change often, so this classifies by HTTP status /
// error status string rather than hardcoding specific RPM/RPD numbers.
export function classifyGeminiError(status, errorBody) {
  const apiStatus = errorBody?.error?.status ?? "";
  const message = String(errorBody?.error?.message ?? "");

  if (/RESOURCE_EXHAUSTED/i.test(apiStatus) || /RESOURCE_EXHAUSTED/i.test(message)) {
    return "quota_exceeded";
  }
  if (status === 429) return "rate_limit";
  if (status === 401 || status === 403 || /api key|permission|unauthorized/i.test(message)) {
    return "auth_error";
  }
  if (status >= 500) return "transient";
  return "other";
}

const ERROR_GUIDANCE = {
  rate_limit:
    "Geminiの短時間レート制限に達しました。少し時間を置いて再試行するか、今回だけこのタスクをClaude自身で続けてください。",
  quota_exceeded:
    "Geminiの無料枠(1日あたりのリクエスト数)の上限に達した可能性があります。日付が変わるまで待つか、今回だけこのタスクをClaude自身で続けてください。",
  auth_error: "GEMINI_API_KEYの設定が正しくない可能性があります。tools/gemini-delegate/.envを確認してください。",
  transient: "一時的な通信エラーです。もう一度試してください。",
  other: "予期しないエラーが発生しました。",
};

export function describeGeminiError(status, errorBody) {
  const kind = classifyGeminiError(status, errorBody);
  return { kind, guidance: ERROR_GUIDANCE[kind] ?? ERROR_GUIDANCE.other };
}

// Plain text generation. Throws GeminiApiError (status + guidance) on failure.
export async function askGemini(prompt, { maxOutputTokens = 4000 } = {}) {
  assertSafeToSend(prompt, "prompt");
  const apiKey = requireApiKey();
  const model = getGeminiModel();
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

  const response = await undiciFetch(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-goog-api-key": apiKey,
    },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { maxOutputTokens },
    }),
    dispatcher: getDispatcher() ?? undefined,
  });

  const bodyText = await response.text();
  let bodyJson;
  try {
    bodyJson = JSON.parse(bodyText);
  } catch {
    bodyJson = null;
  }

  if (!response.ok) {
    const { kind, guidance } = describeGeminiError(response.status, bodyJson);
    const err = new Error(`Gemini API error (${response.status}, ${kind}): ${guidance}`);
    err.kind = kind;
    err.status = response.status;
    err.guidance = guidance;
    throw err;
  }

  const text = bodyJson?.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
  if (!text) {
    throw new Error(`Geminiから空の応答が返されました: ${bodyText.slice(0, 500)}`);
  }
  return text;
}
