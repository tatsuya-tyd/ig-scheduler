import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { ValidationError, NotFoundError, ConflictError } from "../lib/posts/errors";

const sessionMock = vi.hoisted(() => ({ getSession: vi.fn() }));
const serviceMock = vi.hoisted(() => ({
  listPosts: vi.fn(),
  createPost: vi.fn(),
  getOwnedPost: vi.fn(),
  updatePost: vi.fn(),
  deletePost: vi.fn(),
}));

vi.mock("@/lib/auth/session", () => sessionMock);
vi.mock("@/lib/posts/service", () => serviceMock);

import { GET as listGET, POST as listPOST } from "../app/api/posts/route";
import { GET as idGET, PATCH as idPATCH, DELETE as idDELETE } from "../app/api/posts/[id]/route";

function jsonRequest(url: string, init?: RequestInit) {
  return new NextRequest(url, init);
}

beforeEach(() => {
  vi.resetAllMocks();
});

describe("GET /api/posts", () => {
  it("returns 401 when not authenticated", async () => {
    sessionMock.getSession.mockResolvedValue(null);
    const res = await listGET(jsonRequest("http://localhost/api/posts"));
    expect(res.status).toBe(401);
  });

  it("returns posts scoped to the session account with parsed filters", async () => {
    sessionMock.getSession.mockResolvedValue({ igAccountId: "acc-1" });
    serviceMock.listPosts.mockResolvedValue([{ id: "p1" }]);

    const res = await listGET(jsonRequest("http://localhost/api/posts?status=SCHEDULED&from=2026-01-01&to=2026-02-01"));
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.posts).toEqual([{ id: "p1" }]);
    expect(serviceMock.listPosts).toHaveBeenCalledWith("acc-1", {
      status: "SCHEDULED",
      from: "2026-01-01",
      to: "2026-02-01",
    });
  });
});

describe("POST /api/posts", () => {
  it("returns 401 when not authenticated", async () => {
    sessionMock.getSession.mockResolvedValue(null);
    const res = await listPOST(jsonRequest("http://localhost/api/posts", { method: "POST", body: "{}" }));
    expect(res.status).toBe(401);
  });

  it("returns 201 with the created post", async () => {
    sessionMock.getSession.mockResolvedValue({ igAccountId: "acc-1" });
    serviceMock.createPost.mockResolvedValue({ id: "p1" });

    const res = await listPOST(
      jsonRequest("http://localhost/api/posts", { method: "POST", body: JSON.stringify({ caption: "hi" }) })
    );
    const body = await res.json();

    expect(res.status).toBe(201);
    expect(body.post).toEqual({ id: "p1" });
  });

  it("maps ValidationError to 400 with details", async () => {
    sessionMock.getSession.mockResolvedValue({ igAccountId: "acc-1" });
    serviceMock.createPost.mockRejectedValue(new ValidationError("bad input", { field: "caption" }));

    const res = await listPOST(
      jsonRequest("http://localhost/api/posts", { method: "POST", body: JSON.stringify({}) })
    );
    const body = await res.json();

    expect(res.status).toBe(400);
    expect(body.error).toEqual({ field: "caption" });
  });

  it("rethrows unexpected errors", async () => {
    sessionMock.getSession.mockResolvedValue({ igAccountId: "acc-1" });
    serviceMock.createPost.mockRejectedValue(new Error("db down"));

    await expect(
      listPOST(jsonRequest("http://localhost/api/posts", { method: "POST", body: JSON.stringify({}) }))
    ).rejects.toThrow("db down");
  });
});

describe("GET /api/posts/[id]", () => {
  it("returns 401 when not authenticated", async () => {
    sessionMock.getSession.mockResolvedValue(null);
    const res = await idGET(jsonRequest("http://localhost/api/posts/p1"), { params: { id: "p1" } });
    expect(res.status).toBe(401);
  });

  it("returns 404 when the post is not owned by the session account", async () => {
    sessionMock.getSession.mockResolvedValue({ igAccountId: "acc-1" });
    serviceMock.getOwnedPost.mockRejectedValue(new NotFoundError());

    const res = await idGET(jsonRequest("http://localhost/api/posts/p1"), { params: { id: "p1" } });
    expect(res.status).toBe(404);
  });

  it("returns the post on success", async () => {
    sessionMock.getSession.mockResolvedValue({ igAccountId: "acc-1" });
    serviceMock.getOwnedPost.mockResolvedValue({ id: "p1" });

    const res = await idGET(jsonRequest("http://localhost/api/posts/p1"), { params: { id: "p1" } });
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.post).toEqual({ id: "p1" });
  });
});

describe("PATCH /api/posts/[id]", () => {
  it("returns 401 when not authenticated", async () => {
    sessionMock.getSession.mockResolvedValue(null);
    const res = await idPATCH(jsonRequest("http://localhost/api/posts/p1", { method: "PATCH", body: "{}" }), {
      params: { id: "p1" },
    });
    expect(res.status).toBe(401);
  });

  it("maps ConflictError to 409", async () => {
    sessionMock.getSession.mockResolvedValue({ igAccountId: "acc-1" });
    serviceMock.updatePost.mockRejectedValue(new ConflictError("cannot edit a PUBLISHED post"));

    const res = await idPATCH(
      jsonRequest("http://localhost/api/posts/p1", { method: "PATCH", body: JSON.stringify({}) }),
      { params: { id: "p1" } }
    );
    const body = await res.json();
    expect(res.status).toBe(409);
    expect(body.error).toBe("cannot edit a PUBLISHED post");
  });

  it("maps NotFoundError to 404", async () => {
    sessionMock.getSession.mockResolvedValue({ igAccountId: "acc-1" });
    serviceMock.updatePost.mockRejectedValue(new NotFoundError());

    const res = await idPATCH(
      jsonRequest("http://localhost/api/posts/p1", { method: "PATCH", body: JSON.stringify({}) }),
      { params: { id: "p1" } }
    );
    expect(res.status).toBe(404);
  });

  it("maps ValidationError to 400", async () => {
    sessionMock.getSession.mockResolvedValue({ igAccountId: "acc-1" });
    serviceMock.updatePost.mockRejectedValue(new ValidationError("invalid"));

    const res = await idPATCH(
      jsonRequest("http://localhost/api/posts/p1", { method: "PATCH", body: JSON.stringify({}) }),
      { params: { id: "p1" } }
    );
    expect(res.status).toBe(400);
  });

  it("returns the updated post on success", async () => {
    sessionMock.getSession.mockResolvedValue({ igAccountId: "acc-1" });
    serviceMock.updatePost.mockResolvedValue({ id: "p1", caption: "updated" });

    const res = await idPATCH(
      jsonRequest("http://localhost/api/posts/p1", { method: "PATCH", body: JSON.stringify({ caption: "updated" }) }),
      { params: { id: "p1" } }
    );
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.post.caption).toBe("updated");
  });
});

describe("DELETE /api/posts/[id]", () => {
  it("returns 401 when not authenticated", async () => {
    sessionMock.getSession.mockResolvedValue(null);
    const res = await idDELETE(jsonRequest("http://localhost/api/posts/p1", { method: "DELETE" }), {
      params: { id: "p1" },
    });
    expect(res.status).toBe(401);
  });

  it("maps ConflictError to 409", async () => {
    sessionMock.getSession.mockResolvedValue({ igAccountId: "acc-1" });
    serviceMock.deletePost.mockRejectedValue(new ConflictError("cannot delete a PUBLISHING post"));

    const res = await idDELETE(jsonRequest("http://localhost/api/posts/p1", { method: "DELETE" }), {
      params: { id: "p1" },
    });
    expect(res.status).toBe(409);
  });

  it("maps NotFoundError to 404", async () => {
    sessionMock.getSession.mockResolvedValue({ igAccountId: "acc-1" });
    serviceMock.deletePost.mockRejectedValue(new NotFoundError());

    const res = await idDELETE(jsonRequest("http://localhost/api/posts/p1", { method: "DELETE" }), {
      params: { id: "p1" },
    });
    expect(res.status).toBe(404);
  });

  it("returns ok on success", async () => {
    sessionMock.getSession.mockResolvedValue({ igAccountId: "acc-1" });
    serviceMock.deletePost.mockResolvedValue(undefined);

    const res = await idDELETE(jsonRequest("http://localhost/api/posts/p1", { method: "DELETE" }), {
      params: { id: "p1" },
    });
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.ok).toBe(true);
  });
});
