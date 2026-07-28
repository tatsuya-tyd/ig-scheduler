import type { GraphClient } from "./graphClient";
import type { MediaType } from "@/lib/types";

export interface PublishableMediaItem {
  publicUrl: string;
  mimeType: string;
  sortOrder: number;
}

export interface PublishablePost {
  id: string;
  caption: string;
  mediaType: MediaType;
  mediaItems: PublishableMediaItem[];
}

export interface PublishResult {
  igMediaId: string;
  igContainerId: string;
}

export interface PublishOptions {
  /** Called as soon as a container id exists, so callers can persist it for crash-recovery. */
  onContainerCreated?: (containerId: string) => Promise<void> | void;
  pollIntervalMs?: number;
  pollTimeoutMs?: number;
}

const DEFAULT_POLL_INTERVAL_MS = 3000;
const DEFAULT_POLL_TIMEOUT_MS = 60_000;

function isVideoMime(mimeType: string): boolean {
  return mimeType.startsWith("video/");
}

async function createImageContainer(
  client: GraphClient,
  igUserId: string,
  accessToken: string,
  imageUrl: string,
  caption: string,
): Promise<string> {
  const res = await client.post<{ id: string }>(`/${igUserId}/media`, {
    image_url: imageUrl,
    caption,
    access_token: accessToken,
  });
  return res.id;
}

async function createVideoContainer(
  client: GraphClient,
  igUserId: string,
  accessToken: string,
  videoUrl: string,
  caption: string,
): Promise<string> {
  const res = await client.post<{ id: string }>(`/${igUserId}/media`, {
    media_type: "REELS",
    video_url: videoUrl,
    caption,
    access_token: accessToken,
  });
  return res.id;
}

async function createCarouselItemContainer(
  client: GraphClient,
  igUserId: string,
  accessToken: string,
  item: PublishableMediaItem,
): Promise<string> {
  const params: Record<string, string> = {
    is_carousel_item: "true",
    access_token: accessToken,
  };
  if (isVideoMime(item.mimeType)) {
    params.media_type = "VIDEO";
    params.video_url = item.publicUrl;
  } else {
    params.image_url = item.publicUrl;
  }
  const res = await client.post<{ id: string }>(`/${igUserId}/media`, params);
  return res.id;
}

async function createCarouselContainer(
  client: GraphClient,
  igUserId: string,
  accessToken: string,
  childIds: string[],
  caption: string,
): Promise<string> {
  const res = await client.post<{ id: string }>(`/${igUserId}/media`, {
    media_type: "CAROUSEL",
    children: childIds.join(","),
    caption,
    access_token: accessToken,
  });
  return res.id;
}

export type ContainerStatus = "IN_PROGRESS" | "FINISHED" | "ERROR" | "EXPIRED" | "PUBLISHED";

export async function getContainerStatus(
  client: GraphClient,
  containerId: string,
  accessToken: string,
): Promise<ContainerStatus> {
  const res = await client.get<{ status_code: ContainerStatus }>(`/${containerId}`, {
    fields: "status_code",
    access_token: accessToken,
  });
  return res.status_code;
}

/** Polls a media container until it reaches FINISHED, or throws on ERROR/EXPIRED/timeout. */
export async function pollContainerStatus(
  client: GraphClient,
  containerId: string,
  accessToken: string,
  opts: { pollIntervalMs?: number; pollTimeoutMs?: number } = {},
): Promise<void> {
  const intervalMs = opts.pollIntervalMs ?? DEFAULT_POLL_INTERVAL_MS;
  const timeoutMs = opts.pollTimeoutMs ?? DEFAULT_POLL_TIMEOUT_MS;
  const deadline = Date.now() + timeoutMs;

  for (;;) {
    const status = await getContainerStatus(client, containerId, accessToken);
    if (status === "FINISHED") return;
    if (status === "ERROR" || status === "EXPIRED") {
      throw new Error(`Media container ${containerId} failed processing with status ${status}`);
    }
    if (Date.now() >= deadline) {
      throw new Error(`Timed out waiting for media container ${containerId} to finish processing`);
    }
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }
}

async function publishContainer(
  client: GraphClient,
  igUserId: string,
  accessToken: string,
  containerId: string,
): Promise<string> {
  const res = await client.post<{ id: string }>(`/${igUserId}/media_publish`, {
    creation_id: containerId,
    access_token: accessToken,
  });
  return res.id;
}

/**
 * Full two-step Instagram Graph API publish flow: create a media container,
 * wait for it to finish processing (video/carousel only), then publish it.
 */
export async function publishPost(
  client: GraphClient,
  igUserId: string,
  accessToken: string,
  post: PublishablePost,
  opts: PublishOptions = {},
): Promise<PublishResult> {
  const items = [...post.mediaItems].sort((a, b) => a.sortOrder - b.sortOrder);
  let containerId: string;
  let needsPolling: boolean;

  if (post.mediaType === "IMAGE") {
    const item = items[0];
    if (!item) throw new Error("IMAGE post requires exactly one media item");
    containerId = await createImageContainer(client, igUserId, accessToken, item.publicUrl, post.caption);
    needsPolling = false;
  } else if (post.mediaType === "VIDEO") {
    const item = items[0];
    if (!item) throw new Error("VIDEO post requires exactly one media item");
    containerId = await createVideoContainer(client, igUserId, accessToken, item.publicUrl, post.caption);
    needsPolling = true;
  } else {
    if (items.length < 2 || items.length > 10) {
      throw new Error("CAROUSEL post requires between 2 and 10 media items");
    }
    const childIds: string[] = [];
    for (const item of items) {
      const childId = await createCarouselItemContainer(client, igUserId, accessToken, item);
      childIds.push(childId);
    }
    containerId = await createCarouselContainer(client, igUserId, accessToken, childIds, post.caption);
    needsPolling = true;
  }

  await opts.onContainerCreated?.(containerId);

  if (needsPolling) {
    await pollContainerStatus(client, containerId, accessToken, {
      pollIntervalMs: opts.pollIntervalMs,
      pollTimeoutMs: opts.pollTimeoutMs,
    });
  }

  const igMediaId = await publishContainer(client, igUserId, accessToken, containerId);
  return { igMediaId, igContainerId: containerId };
}
