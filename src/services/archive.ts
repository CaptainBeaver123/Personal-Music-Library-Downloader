import type { DiscoveryTrack, SearchFilter } from "@/types/music";

interface ArchiveDoc {
  identifier: string;
  title?: string;
  creator?: string | string[];
  year?: string | number;
  date?: string;
  licenseurl?: string;
  subject?: string | string[];
  description?: string;
}

function buildArchiveQuery(query: string, filter: SearchFilter): string {
  const safe = query.replace(/["()]/g, " ").trim();
  const base = "mediatype:(audio)";
  if (!safe) return base;
  if (filter === "artist") return `${base} AND creator:(${safe})`;
  if (filter === "track" || filter === "album") return `${base} AND title:(${safe})`;
  return `${base} AND (${safe})`;
}

/**
 * Search Internet Archive audio items whose metadata is publicly accessible.
 * Marks items as downloadable when an open license URL is explicitly present or
 * links users to the official Archive item page so permissions can be reviewed.
 */
export async function searchInternetArchive(
  query: string,
  filter: SearchFilter = "all",
  page = 1,
  limit = 10
): Promise<DiscoveryTrack[]> {
  const q = buildArchiveQuery(query, filter);
  const params = new URLSearchParams({
    q,
    "fl[]": "identifier",
    rows: String(limit),
    page: String(Math.max(1, page)),
    output: "json",
  });
  // Append multiple fl[] fields cleanly
  for (const field of ["title", "creator", "year", "date", "licenseurl"]) {
    params.append("fl[]", field);
  }

  const response = await fetch(
    `https://archive.org/advancedsearch.php?${params.toString()}`,
    {
      headers: {
        "User-Agent": "SONORA-Music-Library/2.0",
      },
      signal: AbortSignal.timeout(8000),
    }
  );

  if (!response.ok) {
    throw new Error(`Internet Archive returned HTTP ${response.status}.`);
  }

  const data = (await response.json()) as {
    response?: { docs?: ArchiveDoc[] };
  };
  const docs = data.response?.docs ?? [];

  return docs.map((doc): DiscoveryTrack => {
    const artist = Array.isArray(doc.creator)
      ? doc.creator.join(", ")
      : doc.creator || "Archive Contributor";

    const yearRaw = doc.year ?? (typeof doc.date === "string" ? doc.date.slice(0, 4) : undefined);
    const releaseYear = yearRaw ? String(yearRaw).slice(0, 4) : undefined;
    const hasOpenLicense = Boolean(doc.licenseurl);

    return {
      id: `ia_${doc.identifier}`,
      provider: "archive",
      providerLabel: "Internet Archive",
      title: doc.title || doc.identifier,
      artist,
      album: "Internet Archive Audio",
      releaseYear,
      durationMs: 0,
      albumArt: `https://archive.org/services/img/${encodeURIComponent(doc.identifier)}`,
      externalUrl: `https://archive.org/details/${encodeURIComponent(doc.identifier)}`,
      license: hasOpenLicense ? "Open License (Verify)" : "Archive Item (Check License)",
      downloadable: false,
      audioNote: hasOpenLicense
        ? "Open-licensed Archive item. Open item page to choose authorized MP3/FLAC/OGG files."
        : "Review licensing terms on the Internet Archive page before downloading.",
    };
  });
}
