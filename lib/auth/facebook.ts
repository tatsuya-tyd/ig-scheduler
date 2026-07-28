const GRAPH_VERSION = process.env.META_GRAPH_API_VERSION || "v19.0";
const GRAPH_BASE = `https://graph.facebook.com/${GRAPH_VERSION}`;

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  return value;
}

export function buildAuthUrl(state: string): string {
  const params = new URLSearchParams({
    client_id: requireEnv("META_APP_ID"),
    redirect_uri: requireEnv("META_REDIRECT_URI"),
    state,
    scope: [
      "pages_show_list",
      "instagram_basic",
      "instagram_content_publish",
      "pages_read_engagement",
      "business_management",
    ].join(","),
    response_type: "code",
  });
  return `https://www.facebook.com/${GRAPH_VERSION}/dialog/oauth?${params.toString()}`;
}

interface TokenResponse {
  access_token: string;
  token_type?: string;
  expires_in?: number;
}

async function graphFetch<T>(path: string, params: Record<string, string>): Promise<T> {
  const url = `${GRAPH_BASE}${path}?${new URLSearchParams(params).toString()}`;
  const res = await fetch(url);
  const body = await res.json();
  if (!res.ok) {
    const message = body?.error?.message || `Graph API request failed (${res.status})`;
    throw new Error(message);
  }
  return body as T;
}

export async function exchangeCodeForToken(code: string): Promise<{ accessToken: string; expiresIn?: number }> {
  const data = await graphFetch<TokenResponse>("/oauth/access_token", {
    client_id: requireEnv("META_APP_ID"),
    client_secret: requireEnv("META_APP_SECRET"),
    redirect_uri: requireEnv("META_REDIRECT_URI"),
    code,
  });
  return { accessToken: data.access_token, expiresIn: data.expires_in };
}

export async function getLongLivedUserToken(
  shortLivedToken: string,
): Promise<{ accessToken: string; expiresIn: number }> {
  const data = await graphFetch<TokenResponse>("/oauth/access_token", {
    grant_type: "fb_exchange_token",
    client_id: requireEnv("META_APP_ID"),
    client_secret: requireEnv("META_APP_SECRET"),
    fb_exchange_token: shortLivedToken,
  });
  // Facebook returns ~60 days (5184000s) for long-lived user tokens; default
  // defensively if the field is ever omitted.
  return { accessToken: data.access_token, expiresIn: data.expires_in ?? 60 * 24 * 60 * 60 };
}

export async function getFacebookUserId(userAccessToken: string): Promise<string> {
  const data = await graphFetch<{ id: string }>("/me", { access_token: userAccessToken });
  return data.id;
}

export interface FacebookPage {
  id: string;
  name: string;
  access_token: string;
}

export async function getFacebookPages(userAccessToken: string): Promise<FacebookPage[]> {
  const data = await graphFetch<{ data: FacebookPage[] }>("/me/accounts", {
    access_token: userAccessToken,
  });
  return data.data;
}
