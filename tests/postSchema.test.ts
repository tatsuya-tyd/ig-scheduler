import { describe, it, expect } from "vitest";
import { postInputSchema, deriveMediaType } from "../lib/validation/postSchema";

describe("postInputSchema", () => {
  const validMediaItem = {
    fileName: "a.jpg",
    publicUrl: "https://example.com/a.jpg",
    mimeType: "image/jpeg",
    sizeBytes: 1000,
    sortOrder: 0,
  };

  it("accepts a valid draft payload with no scheduledAt", () => {
    const result = postInputSchema.safeParse({ caption: "hello", mediaItems: [validMediaItem] });
    expect(result.success).toBe(true);
  });

  it("rejects a payload with zero media items", () => {
    const result = postInputSchema.safeParse({ caption: "hello", mediaItems: [] });
    expect(result.success).toBe(false);
  });

  it("rejects more than 10 media items", () => {
    const items = Array.from({ length: 11 }, (_, i) => ({ ...validMediaItem, fileName: `${i}.jpg`, sortOrder: i }));
    const result = postInputSchema.safeParse({ caption: "hello", mediaItems: items });
    expect(result.success).toBe(false);
  });

  it("rejects a caption over 2200 characters", () => {
    const result = postInputSchema.safeParse({ caption: "a".repeat(2201), mediaItems: [validMediaItem] });
    expect(result.success).toBe(false);
  });
});

describe("deriveMediaType", () => {
  it("returns IMAGE for a single image item", () => {
    expect(deriveMediaType([{ mimeType: "image/jpeg" }])).toBe("IMAGE");
  });

  it("returns VIDEO for a single video item", () => {
    expect(deriveMediaType([{ mimeType: "video/mp4" }])).toBe("VIDEO");
  });

  it("returns CAROUSEL for 2-10 items", () => {
    const items = Array.from({ length: 5 }, () => ({ mimeType: "image/jpeg" }));
    expect(deriveMediaType(items)).toBe("CAROUSEL");
  });

  it("throws for more than 10 items", () => {
    const items = Array.from({ length: 11 }, () => ({ mimeType: "image/jpeg" }));
    expect(() => deriveMediaType(items)).toThrow(/at most 10/);
  });

  it("throws for zero items", () => {
    expect(() => deriveMediaType([])).toThrow(/At least one/);
  });
});
