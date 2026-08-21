import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const sessionMock = vi.hoisted(() => ({ clearSession: vi.fn() }));

vi.mock("@/lib/auth/session", () => sessionMock);

import { POST } from "../app/api/auth/logout/route";

beforeEach(() => {
  vi.resetAllMocks();
});

describe("POST /api/auth/logout", () => {
  it("clears the session and redirects to /login", async () => {
    const res = await POST(new NextRequest("http://localhost/api/auth/logout", { method: "POST" }));

    expect(sessionMock.clearSession).toHaveBeenCalledOnce();
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("http://localhost/login");
  });
});
