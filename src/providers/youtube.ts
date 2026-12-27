import type { DiscoveryTrack, SearchFilter } from "@/types/music";

interface YouTubeSearchItem {
  id?: { videoId?: string };
  snippet?: {
    title?: string;
    channelTitle?: string;
    publishedAt?: string;
    thumbnails?: {
      high?: { url?: string };
      medium?: { url?: string };
      default?: { url?: string };
    };
  };
}

interface YouTubeVideoDetail {
  id: string;
  contentDetails?: { duration?: string };
}

function parseIsoDurationToMs(iso?: string): number {
  if (!iso) return 0;
  const match = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return 0;
  const hours = Number(match[1] || 0);
  const minutes = Number(match[2] || 0);
  const seconds = Number(match[3] || 0);
  return (hours * 3600 + minutes * 60 + seconds) * 1000;
}

function classifyYouTubeVideo(title: string, channel: string): string {
  const t = title.toLowerCase();
  const c = channel.toLowerCase();

  if (t.includes("remix")) return "Remix";
  if (t.includes("live") || t.includes("concert") || t.includes("performance")) {
    return "Live Performance";
  }
  if (t.includes("cover")) return "Cover";
  if (t.includes("official music video") || t.includes("official video")) {
    return "Official Music Video";
  }
  if (
    t.includes("official audio") ||
    c.endsWith("- topic") ||
    c.includes("vevo") ||
    c.includes("official")
  ) {
    return "Official Audio";
  }
  return "Fan Upload";
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

/**
 * Search YouTube Data API v3 for music discovery and listening destinations.
 * Strictly streaming/discovery only — never extracts or downloads YouTube audio.
 * Requires server-side YOUTUBE_API_KEY environment variable.
 */
export async function searchYouTube(
  query: string,
  filter: SearchFilter = "all",
  limit = 6
): Promise<{ tracks: DiscoveryTrack[]; configured: boolean }> {
  const apiKey = process.env.YOUTUBE_API_KEY?.trim();
  if (!apiKey) {
    return { tracks: [], configured: false };
  }

  let q = query.trim();
  if (!q) return { tracks: [], configured: true };
  if (filter === "track") q = `${q} official audio`;
  else if (filter === "album") q = `${q} full album`;

  const searchParams = new URLSearchParams({
    part: "snippet",
    type: "video",
    videoCategoryId: "10", // Music category
    maxResults: String(Math.min(10, Math.max(1, limit))),
    q,
    key: apiKey,
  });

  const searchRes = await fetch(
    `https://www.googleapis.com/youtube/v3/search?${searchParams.toString()}`,
    { signal: AbortSignal.timeout(8000) }
  );

  if (searchRes.status === 403) {
    throw new Error("YouTube API quota exceeded or key restricted.");
  }
  if (!searchRes.ok) {
    throw new Error(`YouTube API returned HTTP ${searchRes.status}.`);
  }

  const searchData = (await searchRes.json()) as { items?: YouTubeSearchItem[] };
  const items = (searchData.items ?? []).filter((item) => item.id?.videoId);
  if (items.length === 0) return { tracks: [], configured: true };

  // Fetch durations in a single batched videos.list call (1 quota unit)
  const videoIds = items.map((item) => item.id!.videoId!).join(",");
  const durationMap = new Map<string, number>();

  try {
    const detailsParams = new URLSearchParams({
      part: "contentDetails",
      id: videoIds,
      key: apiKey,
    });
    const detailsRes = await fetch(
      `https://www.googleapis.com/youtube/v3/videos?${detailsParams.toString()}`,
      { signal: AbortSignal.timeout(6000) }
    );
    if (detailsRes.ok) {
      const detailsData = (await detailsRes.json()) as { items?: YouTubeVideoDetail[] };
      for (const v of detailsData.items ?? []) {
        durationMap.set(v.id, parseIsoDurationToMs(v.contentDetails?.duration));
      }
    }
  } catch {
    // Non-fatal: durations remain 0 if videos.list fails
  }

  const tracks = items.map((item): DiscoveryTrack => {
    const videoId = item.id!.videoId!;
    const rawTitle = decodeHtmlEntities(item.snippet?.title || "Untitled Video");
    const channel = decodeHtmlEntities(item.snippet?.channelTitle || "YouTube Channel");
    const releaseYear = item.snippet?.publishedAt
      ? item.snippet.publishedAt.slice(0, 4)
      : undefined;
    const category = classifyYouTubeVideo(rawTitle, channel);

    return {
      id: `yt_${videoId}`,
      provider: "youtube",
      providerLabel: "YouTube",
      title: rawTitle,
      artist: channel.replace(/\s*-\s*Topic$/i, ""),
      album: category,
      releaseYear,
      durationMs: durationMap.get(videoId) || 0,
      albumArt:
        item.snippet?.thumbnails?.high?.url ||
        item.snippet?.thumbnails?.medium?.url ||
        item.snippet?.thumbnails?.default?.url,
      externalUrl: `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`,
      license: "YouTube Streaming Only",
      videoCategory: category,
      downloadable: false,
      audioNote: "Streaming & discovery only. Open on YouTube to listen.",
    };
  });

  return { tracks, configured: true };
}
