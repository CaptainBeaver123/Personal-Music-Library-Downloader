import type { AudioFormat, ParsedSpotifyLink } from "@/types/music";

export function formatDuration(ms?: number): string {
  if (!ms || !Number.isFinite(ms) || ms <= 0) return "—";
  const totalSeconds = Math.floor(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0) {
    return `${hours}:${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;
  }
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const idx = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, idx);
  return `${value >= 10 || idx === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[idx]}`;
}

export function formatDate(timestamp: number): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
    }).format(new Date(timestamp));
  } catch {
    return "";
  }
}

export function detectAudioFormat(fileName: string, mimeType?: string): AudioFormat | null {
  const lower = fileName.toLowerCase();
  if (lower.endsWith(".mp3")) return "MP3";
  if (lower.endsWith(".wav")) return "WAV";
  if (lower.endsWith(".flac")) return "FLAC";
  if (lower.endsWith(".m4a")) return "M4A";
  if (lower.endsWith(".ogg") || lower.endsWith(".oga")) return "OGG";

  const mime = (mimeType || "").toLowerCase();
  if (mime.includes("mpeg") || mime.includes("mp3")) return "MP3";
  if (mime.includes("wav") || mime.includes("x-wav") || mime.includes("wave")) return "WAV";
  if (mime.includes("flac")) return "FLAC";
  if (mime.includes("mp4") || mime.includes("m4a") || mime.includes("aac")) return "M4A";
  if (mime.includes("ogg") || mime.includes("vorbis") || mime.includes("opus")) return "OGG";

  return null;
}

export function mimeForFormat(format: AudioFormat): string {
  switch (format) {
    case "MP3":
      return "audio/mpeg";
    case "WAV":
      return "audio/wav";
    case "FLAC":
      return "audio/flac";
    case "M4A":
      return "audio/mp4";
    case "OGG":
      return "audio/ogg";
  }
}

export function sanitizeFileName(name: string): string {
  return name.replace(/[<>:"/\\|?*\x00-\x1F]/g, "_").trim() || "sonora-export";
}

export function parseArtistTitleFromFileName(fileName: string): {
  title: string;
  artist: string;
} {
  const withoutExt = fileName.replace(/\.(mp3|wav|flac|m4a|ogg|oga)$/i, "").trim();
  const parts = withoutExt.split(" - ");
  if (parts.length >= 2) {
    return {
      artist: parts[0].trim(),
      title: parts.slice(1).join(" - ").trim(),
    };
  }
  return { title: withoutExt || "Untitled Track", artist: "Unknown Artist" };
}

export function createId(prefix = "id"): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

/**
 * Local-only parser for optional user-supplied Spotify reference links.
 * Never makes any network request to Spotify.
 */
export function parseSpotifyReferenceUrl(input: string): ParsedSpotifyLink | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  // Handle spotify:track:<id> URI format
  const uriMatch = trimmed.match(/^spotify:(track|playlist|album|artist):([a-zA-Z0-9]+)$/);
  if (uriMatch) {
    return {
      type: uriMatch[1] as ParsedSpotifyLink["type"],
      id: uriMatch[2],
      originalUrl: trimmed,
    };
  }

  try {
    const url = new URL(trimmed);
    const host = url.hostname.toLowerCase();
    if (host !== "open.spotify.com" && host !== "play.spotify.com") {
      return null;
    }
    const parts = url.pathname
      .split("/")
      .filter(Boolean)
      .filter((p) => !p.startsWith("intl-"));

    if (parts.length >= 2) {
      const type = parts[0];
      const id = parts[1];
      if (
        (type === "track" || type === "playlist" || type === "album" || type === "artist") &&
        /^[a-zA-Z0-9]+$/.test(id)
      ) {
        return {
          type,
          id,
          originalUrl: trimmed,
        };
      }
    }
  } catch {
    return null;
  }

  return null;
}
