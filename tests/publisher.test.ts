import { describe, it, expect, vi } from "vitest";
import { publishPost } from "../lib/instagram/publisher";
import type { GraphClient } from "../lib/instagram/graphClient";

function makeMockClient(overrides: Partial<GraphClient> = {}): GraphClient {
  return {
    get: vi.fn(),
    post: vi.fn(),
    ...overrides,
  };
}

describe("publishPost", () => {
  it("publishes a single image with one container-create call and one publish call", async () => {
    const post = vi
      .fn()
      .mockResolvedValueOnce({ id: "container-1" })
      .mockResolvedValueOnce({ id: "media-1" });
    const client = makeMockClient({ post });

    const result = await publishPost(client, "ig-user-1", "token-1", {
      id: "post-1",
      caption: "hello",
      mediaType: "IMAGE",
      mediaItems: [{ publicUrl: "https://example.com/a.jpg", mimeType: "image/jpeg", sortOrder: 0 }],
    });

    expect(result).toEqual({ igMediaId: "media-1", igContainerId: "container-1" });
    expect(post).toHaveBeenNthCalledWith(
      1,
      "/ig-user-1/media",
      expect.objectContaining({ image_url: "https://example.com/a.jpg", caption: "hello" }),
    );
    expect(post).toHaveBeenNthCalledWith(
      2,
      "/ig-user-1/media_publish",
      expect.objectContaining({ creation_id: "container-1" }),
    );
  });

  it("polls a video container until FINISHED before publishing", async () => {
    const post = vi
      .fn()
      .mockResolvedValueOnce({ id: "container-2" })
      .mockResolvedValueOnce({ id: "media-2" });
    const get = vi
      .fn()
      .mockResolvedValueOnce({ status_code: "IN_PROGRESS" })
      .mockResolvedValueOnce({ status_code: "FINISHED" });
    const client = makeMockClient({ post, get });

    const result = await publishPost(
      client,
      "ig-user-1",
      "token-1",
      {
        id: "post-2",
        caption: "video post",
        mediaType: "VIDEO",
        mediaItems: [{ publicUrl: "https://example.com/a.mp4", mimeType: "video/mp4", sortOrder: 0 }],
      },
      { pollIntervalMs: 0 },
    );

    expect(get).toHaveBeenCalledTimes(2);
    expect(result.igMediaId).toBe("media-2");
  });

  it("throws a terminal-shaped error when the container status is ERROR", async () => {
    const post = vi.fn().mockResolvedValueOnce({ id: "container-3" });
    const get = vi.fn().mockResolvedValueOnce({ status_code: "ERROR" });
    const client = makeMockClient({ post, get });

    await expect(
      publishPost(
        client,
        "ig-user-1",
        "token-1",
        {
          id: "post-3",
          caption: "bad video",
          mediaType: "VIDEO",
          mediaItems: [{ publicUrl: "https://example.com/bad.mp4", mimeType: "video/mp4", sortOrder: 0 }],
        },
        { pollIntervalMs: 0 },
      ),
    ).rejects.toThrow(/status ERROR/);
  });

  it("times out if a container never finishes processing", async () => {
    const post = vi.fn().mockResolvedValueOnce({ id: "container-4" });
    const get = vi.fn().mockResolvedValue({ status_code: "IN_PROGRESS" });
    const client = makeMockClient({ post, get });

    await expect(
      publishPost(
        client,
        "ig-user-1",
        "token-1",
        {
          id: "post-4",
          caption: "stuck video",
          mediaType: "VIDEO",
          mediaItems: [{ publicUrl: "https://example.com/stuck.mp4", mimeType: "video/mp4", sortOrder: 0 }],
        },
        { pollIntervalMs: 0, pollTimeoutMs: 5 },
      ),
    ).rejects.toThrow(/Timed out/);
  });

  it("creates one child container per item, then a parent container, for a carousel", async () => {
    const post = vi
      .fn()
      .mockResolvedValueOnce({ id: "child-1" })
      .mockResolvedValueOnce({ id: "child-2" })
      .mockResolvedValueOnce({ id: "carousel-container" })
      .mockResolvedValueOnce({ id: "media-carousel" });
    const get = vi.fn().mockResolvedValueOnce({ status_code: "FINISHED" });
    const client = makeMockClient({ post, get });

    const result = await publishPost(
      client,
      "ig-user-1",
      "token-1",
      {
        id: "post-5",
        caption: "carousel",
        mediaType: "CAROUSEL",
        mediaItems: [
          { publicUrl: "https://example.com/a.jpg", mimeType: "image/jpeg", sortOrder: 0 },
          { publicUrl: "https://example.com/b.jpg", mimeType: "image/jpeg", sortOrder: 1 },
        ],
      },
      { pollIntervalMs: 0 },
    );

    expect(post).toHaveBeenCalledTimes(4);
    expect(result.igMediaId).toBe("media-carousel");
  });

  it("rejects a carousel with fewer than 2 items", async () => {
    const client = makeMockClient();
    await expect(
      publishPost(client, "ig-user-1", "token-1", {
        id: "post-6",
        caption: "bad carousel",
        mediaType: "CAROUSEL",
        mediaItems: [{ publicUrl: "https://example.com/a.jpg", mimeType: "image/jpeg", sortOrder: 0 }],
      }),
    ).rejects.toThrow(/between 2 and 10/);
  });
});
