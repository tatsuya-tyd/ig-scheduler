import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";

const dbMock = vi.hoisted(() => ({ db: { igAccount: { findFirst: vi.fn() } } }));
const sessionMock = vi.hoisted(() => ({ createSession: vi.fn() }));

vi.mock("@/lib/db", () => dbMock);
vi.mock("@/lib/auth/session", () => sessionMock);

import { POST } from "../app/api/dev/login/route";

beforeEach(() => {
  vi.resetAllMocks();
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("POST /api/dev/login", () => {
  it("returns 404 in production", async () => {
    vi.stubEnv("NODE_ENV", "production");

    const res = await POST(new NextRequest("http://localhost/api/dev/login", { method: "POST" }));
    const body = await res.json();

    expect(res.status).toBe(404);
    expect(body.error).toBe("Not found");
    expect(dbMock.db.igAccount.findFirst).not.toHaveBeenCalled();
  });

  it("redirects with an error when no seed account exists", async () => {
    dbMock.db.igAccount.findFirst.mockResolvedValue(null);

    const res = await POST(new NextRequest("http://localhost/api/dev/login", { method: "POST" }));

    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("http://localhost/login?error=no_seed_account");
    expect(sessionMock.createSession).not.toHaveBeenCalled();
  });

  it("creates a session for the first seeded account and redirects to /calendar", async () => {
    dbMock.db.igAccount.findFirst.mockResolvedValue({ id: "acc-1" });

    const res = await POST(new NextRequest("http://localhost/api/dev/login", { method: "POST" }));

    expect(dbMock.db.igAccount.findFirst).toHaveBeenCalledWith({ orderBy: { createdAt: "asc" } });
    expect(sessionMock.createSession).toHaveBeenCalledWith({ igAccountId: "acc-1" });
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("http://localhost/calendar");
  });
});
