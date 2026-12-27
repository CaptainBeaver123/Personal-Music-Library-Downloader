import { createId } from "@/lib/format";

export interface ImportedTrackItem {
  id: string;
  title: string;
  artist: string;
  album: string;
  durationMs: number;
  selected: boolean;
}

/**
 * Simple RFC-4180 aware CSV row parser (handles quoted commas and escaped quotes).
 */
function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function parseDurationInput(raw?: string): number {
  if (!raw) return 0;
  const trimmed = raw.trim();
  if (!trimmed) return 0;

  // Numeric milliseconds
  if (/^\d+$/.test(trimmed)) {
    const num = Number(trimmed);
    return num > 1000 ? num : num * 1000;
  }

  // MM:SS or HH:MM:SS
  const parts = trimmed.split(":").map(Number);
  if (parts.every((p) => Number.isFinite(p))) {
    if (parts.length === 2) return (parts[0] * 60 + parts[1]) * 1000;
    if (parts.length === 3) return (parts[0] * 3600 + parts[1] * 60 + parts[2]) * 1000;
  }

  return 0;
}

/**
 * Parses CSV playlist files including SONORA exports, Exportify exports,
 * and generic Title/Artist/Album/Duration spreadsheets.
 */
export function parseCsvPlaylist(csvText: string): ImportedTrackItem[] {
  const lines = csvText
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) return [];

  const firstRow = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
  const titleIdx = firstRow.findIndex(
    (h) => h === "title" || h === "track name" || h === "song" || h === "name"
  );
  const artistIdx = firstRow.findIndex(
    (h) =>
      h === "artist" ||
      h === "artist name(s)" ||
      h === "artist name" ||
      h === "artists"
  );
  const albumIdx = firstRow.findIndex(
    (h) => h === "album" || h === "album name"
  );
  const durationIdx = firstRow.findIndex(
    (h) => h.includes("duration") || h === "length"
  );

  const hasHeader = titleIdx !== -1 || artistIdx !== -1;
  const startRow = hasHeader ? 1 : 0;

  const tCol = titleIdx !== -1 ? titleIdx : 0;
  const aCol = artistIdx !== -1 ? artistIdx : 1;

  const tracks: ImportedTrackItem[] = [];
  for (let i = startRow; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    const title = (cols[tCol] ?? "").trim();
    const artist = (cols[aCol] ?? "").trim() || "Unknown Artist";
    if (!title) continue;

    tracks.push({
      id: createId("imp"),
      title,
      artist,
      album: albumIdx !== -1 ? (cols[albumIdx] ?? "").trim() : "",
      durationMs: durationIdx !== -1 ? parseDurationInput(cols[durationIdx]) : 0,
      selected: false,
    });
  }

  return tracks;
}

/**
 * Parses manually pasted track lists supporting:
 * - "Artist - Title"
 * - "1. Artist - Title"
 * - "Title by Artist"
 * - "Title\tArtist\tAlbum"
 */
export function parseTextTrackList(text: string): ImportedTrackItem[] {
  const lines = text
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n")
    .map((l) => l.replace(/^\s*\d+[.)]\s*/, "").trim())
    .filter(Boolean);

  const tracks: ImportedTrackItem[] = [];
  for (const line of lines) {
    let title = "";
    let artist = "";
    let album = "";

    if (line.includes("\t")) {
      const parts = line.split("\t").map((p) => p.trim());
      title = parts[0] || "";
      artist = parts[1] || "Unknown Artist";
      album = parts[2] || "";
    } else if (line.includes(" - ")) {
      const [first, ...rest] = line.split(" - ");
      artist = first.trim();
      title = rest.join(" - ").trim();
    } else if (/\s+by\s+/i.test(line)) {
      const [t, ...a] = line.split(/\s+by\s+/i);
      title = t.trim();
      artist = a.join(" by ").trim();
    } else {
      title = line;
      artist = "Unknown Artist";
    }

    if (!title) continue;
    tracks.push({
      id: createId("imp"),
      title,
      artist: artist || "Unknown Artist",
      album,
      durationMs: 0,
      selected: false,
    });
  }

  return tracks;
}

function normalizeForMatch(value: string): string {
  return value
    .toLowerCase()
    .replace(/\(feat\..*?\)/g, "")
    .replace(/\[.*?\]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tokenOverlapScore(a: string, b: string): number {
  const na = normalizeForMatch(a);
  const nb = normalizeForMatch(b);
  if (!na || !nb) return 0;
  if (na === nb) return 1;
  if (na.includes(nb) || nb.includes(na)) return 0.85;

  const setA = new Set(na.split(" ").filter(Boolean));
  const setB = new Set(nb.split(" ").filter(Boolean));
  let overlap = 0;
  for (const token of setA) {
    if (setB.has(token)) overlap++;
  }
  const union = new Set([...setA, ...setB]).size;
  return union > 0 ? overlap / union : 0;
}

export interface MatchConfidence {
  score: number; // 0-100
  level: "high" | "medium" | "low";
}

/**
 * Computes conservative similarity score between imported track metadata and a catalog candidate.
 * Never assumes a similar title alone is the same recording.
 */
export function computeMatchConfidence(
  origTitle: string,
  origArtist: string,
  candTitle: string,
  candArtist: string
): MatchConfidence {
  const titleScore = tokenOverlapScore(origTitle, candTitle);
  const hasOrigArtist =
    origArtist.trim() !== "" && origArtist.toLowerCase() !== "unknown artist";
  const artistScore = hasOrigArtist ? tokenOverlapScore(origArtist, candArtist) : 0.4;

  const weighted = hasOrigArtist
    ? titleScore * 0.58 + artistScore * 0.42
    : titleScore * 0.8;

  const score = Math.round(Math.min(1, weighted) * 100);
  const level: MatchConfidence["level"] =
    score >= 82 ? "high" : score >= 55 ? "medium" : "low";

  return { score, level };
}
