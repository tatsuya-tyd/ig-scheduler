import { GraphApiError } from "../instagram/graphClient";

export type ErrorClassification = "retryable" | "terminal";

// Rate-limit / transient server-side Graph API error codes.
// 4 = app request limit, 17 = user request limit, 32 = page request limit,
// 613 = custom rate limit, 2 = transient service/internal error, 1 = unknown/generic.
const RETRYABLE_CODES = new Set([1, 2, 4, 17, 32, 613]);

export function classifyError(error: unknown): ErrorClassification {
  if (error instanceof GraphApiError && typeof error.code === "number") {
    return RETRYABLE_CODES.has(error.code) ? "retryable" : "terminal";
  }
  if (error instanceof Error) {
    if (/timed out/i.test(error.message)) return "retryable";
    if (/status (ERROR|EXPIRED)/.test(error.message)) return "terminal";
  }
  // Network errors and anything unclassified are treated as transient.
  return "retryable";
}

export const MAX_ATTEMPTS = 3;
export const RETRY_BACKOFF_MINUTES = 5;
export const PUBLISHING_STUCK_TIMEOUT_MS = 10 * 60 * 1000; // 10 minutes
export const TOKEN_REFRESH_LOOKAHEAD_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
