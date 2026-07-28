import { z } from "zod";
import type { MediaType } from "@/lib/types";

export const mediaItemSchema = z.object({
  fileName: z.string().min(1),
  publicUrl: z.string().url(),
  mimeType: z.string().min(1),
  sizeBytes: z.number().int().positive(),
  sortOrder: z.number().int().nonnegative().default(0),
});

export const postInputSchema = z.object({
  caption: z.string().max(2200).default(""),
  mediaItems: z.array(mediaItemSchema).min(1).max(10),
  scheduledAt: z.string().datetime().nullable().optional(),
});

export type PostInput = z.infer<typeof postInputSchema>;
export type MediaItemInput = z.infer<typeof mediaItemSchema>;

export function deriveMediaType(items: { mimeType: string }[]): MediaType {
  if (items.length === 0) {
    throw new Error("At least one media item is required");
  }
  if (items.length === 1) {
    return items[0].mimeType.startsWith("video/") ? "VIDEO" : "IMAGE";
  }
  if (items.length > 10) {
    throw new Error("Carousel posts support at most 10 media items");
  }
  return "CAROUSEL";
}
