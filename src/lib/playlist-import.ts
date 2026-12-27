import { createId, sanitizeFileName } from "@/lib/format";
import type { DiscoveryTrack, LocalAudioFile } from "@/types/music";

export interface ImportedTrackItem {
  id: string;
  title: string;
  artist: string;
  album: string;
  durationMs: number;
  releaseYear?: string;
  sourceUrl?: string;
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

  if (/^\d+$/.test(trimmed)) {
    const num = Number(trimmed);
    return num > 1000 ? num : num * 1000;
  }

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
  const yearIdx = firstRow.findIndex(
    (h) => h.includes("year") || h.includes("release date")
  );
  const urlIdx = firstRow.findIndex(
    (h) => h.includes("url") || h.includes("uri") || h.includes("link")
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

    const rawYear = yearIdx !== -1 ? (cols[yearIdx] ?? "").trim() : "";

    tracks.push({
      id: createId("imp"),
      title,
      artist,
      album: albumIdx !== -1 ? (cols[albumIdx] ?? "").trim() : "",
      durationMs: durationIdx !== -1 ? parseDurationInput(cols[durationIdx]) : 0,
      releaseYear: rawYear ? rawYear.slice(0, 4) : undefined,
      sourceUrl: urlIdx !== -1 ? (cols[urlIdx] ?? "").trim() || undefined : undefined,
      selected: false,
    });
  }

  return tracks;
}

/**
 * Parses M3U / M3U8 playlist files (#EXTINF:seconds,Artist - Title).
 */
export function parseM3uPlaylist(m3uText: string): {
  playlistName?: string;
  tracks: ImportedTrackItem[];
} {
  const lines = m3uText
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  let playlistName: string | undefined;
  const tracks: ImportedTrackItem[] = [];
  let pendingExtInf: { durationMs: number; artist: string; title: string } | null = null;

  for (const line of lines) {
    if (line.startsWith("#PLAYLIST:")) {
      playlistName = line.slice("#PLAYLIST:".length).trim() || undefined;
      continue;
    }
    if (line.startsWith("#EXTINF:")) {
      const info = line.slice("#EXTINF:".length);
      const commaIdx = info.indexOf(",");
      const durationSec = commaIdx !== -1 ? Number(info.slice(0, commaIdx)) : -1;
      const label = commaIdx !== -1 ? info.slice(commaIdx + 1).trim() : info.trim();
      const dashParts = label.split(" - ");
      const artist = dashParts.length >= 2 ? dashParts[0].trim() : "Unknown Artist";
      const title =
        dashParts.length >= 2 ? dashParts.slice(1).join(" - ").trim() : label;
      pendingExtInf = {
        durationMs: Number.isFinite(durationSec) && durationSec > 0 ? durationSec * 1000 : 0,
        artist,
        title,
      };
      continue;
    }
    if (line.startsWith("#")) continue;

    if (pendingExtInf) {
      tracks.push({
        id: createId("imp"),
        title: pendingExtInf.title || "Untitled Track",
        artist: pendingExtInf.artist || "Unknown Artist",
        album: "",
        durationMs: pendingExtInf.durationMs,
        sourceUrl: /^https?:\/\//i.test(line) ? line : undefined,
        selected: false,
      });
      pendingExtInf = null;
    } else {
      const base = line.split("/").pop()?.replace(/\.(mp3|wav|flac|m4a|ogg|oga)$/i, "") || line;
      const dashParts = base.split(" - ");
      tracks.push({
        id: createId("imp"),
        artist: dashParts.length >= 2 ? dashParts[0].trim() : "Unknown Artist",
        title: dashParts.length >= 2 ? dashParts.slice(1).join(" - ").trim() : base.trim(),
        album: "",
        durationMs: 0,
        sourceUrl: /^https?:\/\//i.test(line) ? line : undefined,
        selected: false,
      });
    }
  }

  return { playlistName, tracks };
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

const VARIANT_KEYWORDS = [
  "remix",
  "live",
  "cover",
  "karaoke",
  "instrumental",
  "acoustic",
  "demo",
  "sped up",
  "slowed",
  "reverb",
  "mashup",
];

function detectVariants(title: string): Set<string> {
  const lower = title.toLowerCase();
  const found = new Set<string>();
  for (const kw of VARIANT_KEYWORDS) {
    if (lower.includes(kw)) found.add(kw);
  }
  return found;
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
  label: "High Match" | "Possible Match" | "No Match";
  variantWarning?: string;
}

/**
 * Computes conservative similarity score between imported track metadata and a catalog candidate.
 * Never automatically treats a remix, live recording, cover, or alternate version as the original.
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

  let weighted = hasOrigArtist
    ? titleScore * 0.58 + artistScore * 0.42
    : titleScore * 0.8;

  const origVariants = detectVariants(origTitle);
  const candVariants = detectVariants(candTitle);
  let variantWarning: string | undefined;

  for (const v of candVariants) {
    if (!origVariants.has(v)) {
      weighted = Math.min(weighted, 0.72); // cap below High Match
      variantWarning = `Candidate appears to be a "${v}" version`;
      break;
    }
  }

  const score = Math.round(Math.min(1, weighted) * 100);
  const level: MatchConfidence["level"] =
    score >= 82 ? "high" : score >= 52 ? "medium" : "low";
  const label: MatchConfidence["label"] =
    level === "high" ? "High Match" : level === "medium" ? "Possible Match" : "No Match";

  return { score, level, label, variantWarning };
}

export type AvailabilityLabel =
  | "Download Available"
  | "Streaming Only"
  | "Metadata Only"
  | "License Restricted"
  | "Unavailable";

export function getDownloadAvailability(candidate?: DiscoveryTrack): AvailabilityLabel {
  if (!candidate) return "Unavailable";
  if (candidate.downloadable && candidate.downloadUrl) return "Download Available";
  if (candidate.provider === "musicbrainz") return "Metadata Only";
  if (candidate.provider === "youtube") return "Streaming Only";
  if (candidate.provider === "jamendo") return "Streaming Only";
  if (candidate.provider === "archive") return "License Restricted";
  return "Unavailable";
}

export function exportDownloadHistoryToCsv(downloads: LocalAudioFile[]): void {
  const escape = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const header = ["File Name", "Title", "Artist", "Format", "Size (bytes)", "Source", "Status", "Date"];
  const rows = downloads.map((d) =>
    [
      escape(d.fileName),
      escape(d.title),
      escape(d.artist),
      escape(d.format),
      String(d.sizeBytes || 0),
      escape(d.sourceLabel || d.sourceType),
      escape(d.status),
      escape(new Date(d.dateAdded).toISOString()),
    ].join(",")
  );
  const csv = [header.join(","), ...rows].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${sanitizeFileName("sonora-download-history")}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
