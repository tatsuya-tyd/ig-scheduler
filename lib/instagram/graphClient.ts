const GRAPH_VERSION = process.env.META_GRAPH_API_VERSION || "v19.0";
const GRAPH_BASE = `https://graph.facebook.com/${GRAPH_VERSION}`;

export class GraphApiError extends Error {
  code?: number;
  subcode?: number;
  fbtraceId?: string;
  raw?: unknown;

  constructor(message: string, opts: { code?: number; subcode?: number; fbtraceId?: string; raw?: unknown }) {
    super(message);
    this.name = "GraphApiError";
    this.code = opts.code;
    this.subcode = opts.subcode;
    this.fbtraceId = opts.fbtraceId;
    this.raw = opts.raw;
  }
}

export interface GraphClient {
  get<T>(path: string, params: Record<string, string>): Promise<T>;
  post<T>(path: string, params: Record<string, string>): Promise<T>;
}

async function handleResponse<T>(res: Response): Promise<T> {
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = body?.error ?? {};
    throw new GraphApiError(err.message || `Graph API request failed (${res.status})`, {
      code: err.code,
      subcode: err.error_subcode,
      fbtraceId: err.fbtrace_id,
      raw: body,
    });
  }
  return body as T;
}

/** Real fetch-backed Graph API client. Swap for a mock in tests via dependency injection. */
export function createGraphClient(): GraphClient {
  return {
    async get<T>(path: string, params: Record<string, string>): Promise<T> {
      const url = `${GRAPH_BASE}${path}?${new URLSearchParams(params).toString()}`;
      const res = await fetch(url, { method: "GET" });
      return handleResponse<T>(res);
    },
    async post<T>(path: string, params: Record<string, string>): Promise<T> {
      const url = `${GRAPH_BASE}${path}`;
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams(params).toString(),
      });
      return handleResponse<T>(res);
    },
  };
}
