import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const sessionMock = vi.hoisted(() => ({ getSession: vi.fn() }));
const storageMock = vi.hoisted(() => ({
  validateMediaFile: vi.fn(),
  saveUploadedFile: vi.fn(),
}));

vi.mock("@/lib/auth/session", () => sessionMock);
vi.mock("@/lib/media/storage", () => storageMock);

import { POST } from "../app/api/media/upload/route";

function requestWithForm(form: FormData) {
  return new NextRequest("http://localhost/api/media/upload", { method: "POST", body: form });
}

beforeEach(() => {
  vi.resetAllMocks();
});

describe("POST /api/media/upload", () => {
  it("returns 401 when not authenticated", async () => {
    sessionMock.getSession.mockResolvedValue(null);

    const res = await POST(requestWithForm(new FormData()));

    expect(res.status).toBe(401);
  });

  it("returns 400 when no file is provided", async () => {
    sessionMock.getSession.mockResolvedValue({ igAccountId: "acc-1" });

    const res = await POST(requestWithForm(new FormData()));
    const body = await res.json();

    expect(res.status).toBe(400);
    expect(body.error).toBe("Missing file");
  });

  it("returns 400 when the file fails validation", async () => {
    sessionMock.getSession.mockResolvedValue({ igAccountId: "acc-1" });
    storageMock.validateMediaFile.mockImplementation(() => {
      throw new Error("Unsupported file type: text/plain. Allowed: JPEG, PNG, MP4, MOV.");
    });

    const form = new FormData();
    form.set("file", new File(["hi"], "note.txt", { type: "text/plain" }));

    const res = await POST(requestWithForm(form));
    const body = await res.json();

    expect(res.status).toBe(400);
    expect(body.error).toBe("Unsupported file type: text/plain. Allowed: JPEG, PNG, MP4, MOV.");
  });

  it("saves the file and returns its public URL on success", async () => {
    sessionMock.getSession.mockResolvedValue({ igAccountId: "acc-1" });
    storageMock.validateMediaFile.mockImplementation(() => {});
    storageMock.saveUploadedFile.mockResolvedValue({
      fileName: "123-abc.jpg",
      publicUrl: "http://localhost:3000/uploads/123-abc.jpg",
    });

    const form = new FormData();
    form.set("file", new File(["hi"], "photo.jpg", { type: "image/jpeg" }));

    const res = await POST(requestWithForm(form));
    const body = await res.json();

    expect(storageMock.validateMediaFile).toHaveBeenCalledWith({ type: "image/jpeg", size: 2 });
    expect(storageMock.saveUploadedFile).toHaveBeenCalledWith(expect.any(Buffer), "image/jpeg");
    expect(res.status).toBe(200);
    expect(body).toEqual({
      fileName: "123-abc.jpg",
      publicUrl: "http://localhost:3000/uploads/123-abc.jpg",
      mimeType: "image/jpeg",
      sizeBytes: 2,
    });
  });
});
