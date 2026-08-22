// Blocks credential-shaped strings from being sent to an external LLM.
// Not a secret scanner for the whole repo — just a last-line guard on
// whatever text a caller is about to hand to Gemini.

const PATTERNS = [
  { name: "AWS access key", re: /AKIA[0-9A-Z]{16}/ },
  { name: "private key block", re: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
  { name: "JWT", re: /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/ },
  { name: "Google API key", re: /\bAIza[0-9A-Za-z_-]{35}\b/ },
  { name: "generic key/secret/token assignment", re: /\b(api[_-]?key|secret|token|password)\b\s*[:=]\s*['"]?[A-Za-z0-9_\-/+=]{20,}/i },
];

// Returns { safe: true } or { safe: false, reason: "<pattern name>" }.
export function checkForSecrets(text) {
  for (const { name, re } of PATTERNS) {
    if (re.test(text)) return { safe: false, reason: name };
  }
  return { safe: true };
}

// Throws if the text looks like it contains a credential. Callers should
// call this on every piece of content before it reaches Gemini.
export function assertSafeToSend(text, label = "content") {
  const result = checkForSecrets(text);
  if (!result.safe) {
    throw new Error(
      `[guard] ${label} に認証情報らしき文字列(${result.reason})が含まれているため送信を中止しました。`
    );
  }
}
