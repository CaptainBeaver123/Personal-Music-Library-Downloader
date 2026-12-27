import type { Folder, LocalAudioFile, Playlist, Track } from "@/types/music";
import { sanitizeFileName } from "@/lib/format";

function triggerDownload(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function escapeCsvCell(value: string): string {
  const safe = value.replace(/"/g, '""');
  return `"${safe}"`;
}

export function exportPlaylistToCsv(playlist: Playlist, tracks: Track[]): void {
  const header = ["Title", "Artist", "Album", "Duration (ms)", "Spotify URL", "Source", "Notes"];
  const rows = tracks.map((t) =>
    [
      escapeCsvCell(t.title),
      escapeCsvCell(t.artist),
      escapeCsvCell(t.album),
      String(t.durationMs || 0),
      escapeCsvCell(t.spotifyUrl || ""),
      escapeCsvCell(t.source),
      escapeCsvCell(t.notes || ""),
    ].join(",")
  );
  const csv = [header.join(","), ...rows].join("\n");
  triggerDownload(csv, `${sanitizeFileName(playlist.name)}.csv`, "text/csv;charset=utf-8");
}

export function exportPlaylistToJson(playlist: Playlist, tracks: Track[]): void {
  const payload = {
    exportedAt: new Date().toISOString(),
    app: "SONORA",
    playlist: {
      id: playlist.id,
      name: playlist.name,
      description: playlist.description,
      source: playlist.source,
      spotifyUrl: playlist.spotifyUrl ?? null,
    },
    tracks: tracks.map((t) => ({
      title: t.title,
      artist: t.artist,
      album: t.album,
      durationMs: t.durationMs,
      spotifyUrl: t.spotifyUrl ?? null,
      notes: t.notes || "",
      source: t.source,
      dateAdded: new Date(t.dateAdded).toISOString(),
    })),
  };
  triggerDownload(
    JSON.stringify(payload, null, 2),
    `${sanitizeFileName(playlist.name)}.json`,
    "application/json;charset=utf-8"
  );
}

export function exportPlaylistToM3u(
  playlist: Playlist,
  tracks: Track[],
  downloads: LocalAudioFile[]
): void {
  const lines: string[] = ["#EXTM3U", `#PLAYLIST:${playlist.name}`];
  for (const track of tracks) {
    const seconds = Math.round((track.durationMs || 0) / 1000) || -1;
    lines.push(`#EXTINF:${seconds},${track.artist} - ${track.title}`);
    const localMatch = track.localFileId
      ? downloads.find((d) => d.id === track.localFileId)
      : downloads.find(
          (d) =>
            d.title.toLowerCase() === track.title.toLowerCase() &&
            d.artist.toLowerCase() === track.artist.toLowerCase()
        );
    if (localMatch) {
      lines.push(localMatch.fileName);
    } else if (track.spotifyUrl) {
      lines.push(track.spotifyUrl);
    } else {
      lines.push(`${sanitizeFileName(`${track.artist} - ${track.title}`)}.mp3`);
    }
  }
  triggerDownload(
    lines.join("\n"),
    `${sanitizeFileName(playlist.name)}.m3u`,
    "audio/x-mpegurl;charset=utf-8"
  );
}

export function exportFullLibraryBackup(
  tracks: Track[],
  playlists: Playlist[],
  folders: Folder[]
): void {
  const payload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    app: "SONORA",
    tracks,
    playlists,
    folders,
  };
  triggerDownload(
    JSON.stringify(payload, null, 2),
    `sonora-backup-${new Date().toISOString().slice(0, 10)}.json`,
    "application/json;charset=utf-8"
  );
}

export function downloadLocalBlob(file: LocalAudioFile): void {
  if (!file.blob) return;
  const url = URL.createObjectURL(file.blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = file.fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
