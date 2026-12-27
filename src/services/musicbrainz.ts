import type { DiscoveryTrack, SearchFilter } from "@/types/music";
import { getCoverArtUrl } from "@/services/coverart";

interface MusicBrainzArtistCredit {
  name?: string;
  artist?: { name?: string };
}

interface MusicBrainzRelease {
  id: string;
  title: string;
  date?: string;
}

interface MusicBrainzRecording {
  id: string;
  title: string;
  length?: number;
  "artist-credit"?: MusicBrainzArtistCredit[];
  releases?: MusicBrainzRelease[];
  "first-release-date"?: string;
}

function buildLuceneQuery(query: string, filter: SearchFilter): string {
  const escaped = query.replace(/[+\-&|!(){}[\]^"~*?:\\/]/g, " ").trim();
  if (!escaped) return "";
  if (filter === "track") return `recording:${escaped}`;
  if (filter === "artist") return `artist:${escaped}`;
  if (filter === "album") return `release:${escaped}`;
  return escaped;
}

/**
 * Search MusicBrainz recording metadata (CC0 metadata catalog).
 * Metadata only — MusicBrainz does not host audio streams or downloads.
 */
export async function searchMusicBrainz(
  query: string,
  filter: SearchFilter = "all",
  page = 1,
  limit = 10
): Promise<DiscoveryTrack[]> {
  const lucene = buildLuceneQuery(query, filter);
  if (!lucene) return [];

  const offset = Math.max(0, (page - 1) * limit);
  const url = `https://musicbrainz.org/ws/2/recording?query=${encodeURIComponent(
    lucene
  )}&limit=${limit}&offset=${offset}&fmt=json`;

  const response = await fetch(url, {
    headers: {
      "User-Agent": "SONORA-Music-Library/2.0 (https://github.com/CaptainBeaver123/Personal-Music-Library-Downloader)",
      Accept: "application/json",
    },
    signal: AbortSignal.timeout(8000),
  });

  if (response.status === 503 || response.status === 429) {
    throw new Error("MusicBrainz rate limit reached. Please wait a moment and try again.");
  }

  if (!response.ok) {
    throw new Error(`MusicBrainz returned HTTP ${response.status}.`);
  }

  const data = (await response.json()) as { recordings?: MusicBrainzRecording[] };
  const recordings = data.recordings ?? [];

  return recordings.map((rec): DiscoveryTrack => {
    const artistNames = (rec["artist-credit"] ?? [])
      .map((ac) => ac.name || ac.artist?.name)
      .filter(Boolean)
      .join(", ");

    const primaryRelease = rec.releases?.[0];
    const releaseDate = rec["first-release-date"] || primaryRelease?.date || "";
    const releaseYear = releaseDate ? releaseDate.slice(0, 4) : undefined;

    return {
      id: `mb_${rec.id}`,
      provider: "musicbrainz",
      providerLabel: "MusicBrainz",
      title: rec.title,
      artist: artistNames || "Unknown Artist",
      album: primaryRelease?.title || "Single / Unknown Release",
      releaseYear,
      durationMs: rec.length || 0,
      albumArt: getCoverArtUrl(primaryRelease?.id, 250),
      externalUrl: `https://musicbrainz.org/recording/${rec.id}`,
      license: "Metadata Only (CC0)",
      downloadable: false,
      audioNote: "Metadata reference only — no audio file hosted by MusicBrainz.",
    };
  });
}
