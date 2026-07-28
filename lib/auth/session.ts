import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";

const COOKIE_NAME = "ig_scheduler_session";
const SESSION_DURATION_SECONDS = 60 * 60 * 24 * 30; // 30 days

function getSecret(): Uint8Array {
  const secret = process.env.SESSION_SECRET;
  if (!secret) {
    throw new Error("SESSION_SECRET is not set");
  }
  return new TextEncoder().encode(secret);
}

export interface SessionPayload {
  igAccountId: string;
}

export async function createSession(payload: SessionPayload): Promise<void> {
  const token = await new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DURATION_SECONDS}s`)
    .sign(getSecret());

  cookies().set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DURATION_SECONDS,
  });
}

export async function getSession(): Promise<SessionPayload | null> {
  const token = cookies().get(COOKIE_NAME)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getSecret());
    if (typeof payload.igAccountId !== "string") return null;
    return { igAccountId: payload.igAccountId };
  } catch {
    return null;
  }
}

export function clearSession(): void {
  cookies().delete(COOKIE_NAME);
}

const STATE_COOKIE_NAME = "ig_scheduler_oauth_state";

export function setOAuthState(state: string): void {
  cookies().set(STATE_COOKIE_NAME, state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 10, // 10 minutes
  });
}

export function getOAuthState(): string | undefined {
  return cookies().get(STATE_COOKIE_NAME)?.value;
}

export function clearOAuthState(): void {
  cookies().delete(STATE_COOKIE_NAME);
}

const PENDING_CONNECTION_COOKIE = "ig_scheduler_pending_connection";
const PENDING_CONNECTION_DURATION_SECONDS = 60 * 10; // 10 minutes

export interface PendingConnectionCandidate {
  pageId: string;
  pageName: string;
  pageAccessToken: string;
  igUserId: string;
  igUsername: string;
}

export interface PendingConnectionPayload {
  fbUserId: string;
  userAccessToken: string;
  userTokenExpiresIn: number;
  candidates: PendingConnectionCandidate[];
}

/**
 * Holds OAuth results in a signed, short-lived cookie while the user picks
 * which Facebook Page/Instagram account to connect (only needed when more
 * than one qualifying Page was found).
 */
export async function setPendingConnection(payload: PendingConnectionPayload): Promise<void> {
  const token = await new SignJWT({ ...payload } as unknown as Record<string, unknown>)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${PENDING_CONNECTION_DURATION_SECONDS}s`)
    .sign(getSecret());

  cookies().set(PENDING_CONNECTION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: PENDING_CONNECTION_DURATION_SECONDS,
  });
}

export async function getPendingConnection(): Promise<PendingConnectionPayload | null> {
  const token = cookies().get(PENDING_CONNECTION_COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getSecret());
    return payload as unknown as PendingConnectionPayload;
  } catch {
    return null;
  }
}

export function clearPendingConnection(): void {
  cookies().delete(PENDING_CONNECTION_COOKIE);
}
