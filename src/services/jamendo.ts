import type { DiscoveryTrack, SearchFilter } from "@/types/music";

interface JamendoTrack {
  id: string;
  name: string;
  duration: number; // seconds
  artist_name: string;
  album_name?: string;
  releasedate?: string;
  image?: string;
  album_image?: string;
  shareurl?: string;
  audio?: string;
  audiodownload?: string;
  audiodownload_allowed?: boolean;
  license_ccurl?: string;
}

/**
 * Search Jamendo API v3 for Creative Commons / authorized indie music.
 * Requires JAMENDO_CLIENT_ID server-side environment variable.
 * Free key: https://devportal.jamendo.com/
 */
export async function searchJamendo(
  query: string,
  filter: SearchFilter = "all",
  page = 1,
  limit = 10
): Promise<{ tracks: DiscoveryTrack[]; configured: boolean }> {
  const clientId = process.env.JAMENDO_CLIENT_ID?.trim();
  if (!clientId) {
    return { tracks: [], configured: false };
  }

  const offset = Math.max(0, (page - 1) * limit);
  const params = new URLSearchParams({
    client_id: clientId,
    format: "json",
    limit: String(limit),
    offset: String(offset),
    include: "licenses",
  });

  const trimmed = query.trim();
  if (filter === "track") params.set("namesearch", trimmed);
  else if (filter === "artist") params.set("artist_name", trimmed);
  else if (filter === "album") params.set("album_name", trimmed);
  else params.set("search", trimmed);

  const response = await fetch(`https://api.jamendo.com/v3.0/tracks/?${params.toString()}`, {
    signal: AbortSignal.timeout(8000),
  });

  if (!response.ok) {
    throw new Error(`Jamendo API returned HTTP ${response.status}.`);
  }

  const data = (await response.json()) as {
    headers?: { status?: string; error_message?: string };
    results?: JamendoTrack[];
  };

  if (data.headers?.status === "failed") {
    throw new Error(data.headers.error_message || "Jamendo API request failed.");
  }

  const tracks = (data.results ?? []).map((item): DiscoveryTrack => {
    const allowed = Boolean(item.audiodownload_allowed && item.audiodownload);
    const releaseYear = item.releasedate ? item.releasedate.slice(0, 4) : undefined;
    return {
      id: `jm_${item.id}`,
      provider: "jamendo",
      providerLabel: "Jamendo",
      title: item.name,
      artist: item.artist_name || "Unknown Artist",
      album: item.album_name || "Single",
      releaseYear,
      durationMs: (item.duration || 0) * 1000,
      albumArt: item.album_image || item.image || undefined,
      externalUrl: item.shareurl || undefined,
      license: item.license_ccurl ? "Creative Commons" : "Jamendo License",
      downloadable: allowed,
      downloadUrl: allowed ? item.audiodownload : undefined,
      downloadFormat: allowed ? "MP3" : undefined,
      audioNote: allowed
        ? "Authorized MP3 download via Jamendo."
        : "Discovery metadata only — artist disabled direct downloads.",
    };
  });

  return { tracks, configured: true };
}
