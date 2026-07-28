// SQLite has no native enum support, so Prisma stores these as plain strings.
// These TS unions are the application-level source of truth for valid values.
export type MediaType = "IMAGE" | "VIDEO" | "CAROUSEL";
export type PostStatus = "DRAFT" | "SCHEDULED" | "PUBLISHING" | "PUBLISHED" | "FAILED";
