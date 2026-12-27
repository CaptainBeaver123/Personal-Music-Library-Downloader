import type { AudioFormat, DiscoveryTrack, SearchFilter } from "@/types/music";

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

interface ArchiveFile {
  name?: string;
  format?: string;
  size?: string | number;
  length?: string | number;
}

function buildArchiveQuery(query: string, filter: SearchFilter): string {
  const safe = query.replace(/["()]/g, " ").trim();
  const base = "mediatype:(audio)";
  if (!safe) return base;
  if (filter === "artist") return `${base} AND creator:(${safe})`;
  if (filter === "track" || filter === "album") return `${base} AND title:(${safe})`;
  return `${base} AND (${safe})`;
}

function detectFormatFromName(name: string): AudioFormat | null {
  const lower = name.toLowerCase();
  if (lower.endsWith(".flac")) return "FLAC";
  if (lower.endsWith(".mp3")) return "MP3";
  if (lower.endsWith(".ogg") || lower.endsWith(".oga")) return "OGG";
  if (lower.endsWith(".m4a")) return "M4A";
  if (lower.endsWith(".wav")) return "WAV";
  return null;
}

const FORMAT_PRIORITY: Record<AudioFormat, number> = {
  MP3: 5,
  M4A: 4,
  OGG: 3,
  FLAC: 2,
  WAV: 1,
};

function parseArchiveLengthToMs(length?: string | number): number {
  if (length === undefined || length === null) return 0;
  const raw = String(length).trim();
  if (!raw) return 0;
  if (/^\d+(\.\d+)?$/.test(raw)) return Math.round(Number(raw) * 1000);
  const parts = raw.split(":").map(Number);
  if (parts.every((p) => Number.isFinite(p))) {
    if (parts.length === 2) return (parts[0] * 60 + parts[1]) * 1000;
    if (parts.length === 3) return (parts[0] * 3600 + parts[1] * 60 + parts[2]) * 1000;
  }
  return 0;
}

async function resolveVerifiedArchiveAudio(identifier: string): Promise<{
  downloadUrl: string;
  format: AudioFormat;
  sizeBytes?: number;
  durationMs: number;
} | null> {
  try {
    const res = await fetch(
      `https://archive.org/metadata/${encodeURIComponent(identifier)}/files`,
      {
        headers: { "User-Agent": "SONORA-Music-Library/2.0" },
        signal: AbortSignal.timeout(4000),
      }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as { result?: ArchiveFile[] };
    const files = data.result ?? [];

    const audioCandidates = files
      .map((f) => {
        const name = f.name || "";
        const format = detectFormatFromName(name);
        if (!format) return null;
        const sizeBytes = f.size ? Number(f.size) : undefined;
        // Skip tiny preview/metadata blobs (< 20KB) and huge multi-hour packs (> 50MB)
        if (sizeBytes && (sizeBytes < 20_000 || sizeBytes > 50 * 1024 * 1024)) {
          return null;
        }
        return { name, format, sizeBytes, durationMs: parseArchiveLengthToMs(f.length) };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x))
      .sort((a, b) => FORMAT_PRIORITY[b.format] - FORMAT_PRIORITY[a.format]);

    const best = audioCandidates[0];
    if (!best) return null;

    return {
      downloadUrl: `https://archive.org/download/${encodeURIComponent(
        identifier
      )}/${best.name.split("/").map(encodeURIComponent).join("/")}`,
      format: best.format,
      sizeBytes: best.sizeBytes,
      durationMs: best.durationMs,
    };
  } catch {
    return null;
  }
}

/**
 * Search Internet Archive audio items and actively verify real downloadable audio files
 * via the official metadata API when an explicit open license URL is present.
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
  for (const field of ["title", "creator", "year", "date", "licenseurl"]) {
    params.append("fl[]", field);
  }

  const response = await fetch(
    `https://archive.org/advancedsearch.php?${params.toString()}`,
    {
      headers: { "User-Agent": "SONORA-Music-Library/2.0" },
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

  // Actively verify audio files for up to the first 4 open-licensed items to stay fast & polite
  const licensedIndices: number[] = [];
  docs.forEach((doc, idx) => {
    if (doc.licenseurl && licensedIndices.length < 4) {
      licensedIndices.push(idx);
    }
  });

  const verifiedMap = new Map<
    number,
    Awaited<ReturnType<typeof resolveVerifiedArchiveAudio>>
  >();

  await Promise.all(
    licensedIndices.map(async (idx) => {
      const resolved = await resolveVerifiedArchiveAudio(docs[idx].identifier);
      if (resolved) verifiedMap.set(idx, resolved);
    })
  );

  return docs.map((doc, idx): DiscoveryTrack => {
    const artist = Array.isArray(doc.creator)
      ? doc.creator.join(", ")
      : doc.creator || "Archive Contributor";

    const yearRaw =
      doc.year ?? (typeof doc.date === "string" ? doc.date.slice(0, 4) : undefined);
    const releaseYear = yearRaw ? String(yearRaw).slice(0, 4) : undefined;
    const hasOpenLicense = Boolean(doc.licenseurl);
    const verified = verifiedMap.get(idx);

    return {
      id: `ia_${doc.identifier}`,
      provider: "archive",
      providerLabel: "Internet Archive",
      title: doc.title || doc.identifier,
      artist,
      album: "Internet Archive Audio",
      releaseYear,
      durationMs: verified?.durationMs || 0,
      albumArt: `https://archive.org/services/img/${encodeURIComponent(doc.identifier)}`,
      externalUrl: `https://archive.org/details/${encodeURIComponent(doc.identifier)}`,
      license: hasOpenLicense ? "Open License (Creative Commons)" : "Check License",
      downloadable: Boolean(verified && hasOpenLicense),
      downloadUrl: verified?.downloadUrl,
      downloadFormat: verified?.format,
      fileSizeBytes: verified?.sizeBytes,
      audioNote: verified
        ? `Verified ${verified.format} download available on Internet Archive.`
        : hasOpenLicense
          ? "Open-licensed item. Visit source page to browse available files."
          : "Review licensing terms on Internet Archive before downloading.",
    };
  });
}
