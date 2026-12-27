import type { Folder, Playlist, Track } from "@/types/music";

export function buildSampleData(): {
  folders: Folder[];
  tracks: Track[];
  playlists: Playlist[];
} {
  const now = Date.now();
  const folders: Folder[] = [
    { id: "folder_focus", name: "Deep Focus", color: "#1DB954", createdAt: now - 86400000 * 5 },
    { id: "folder_night", name: "Late Night", color: "#3B82F6", createdAt: now - 86400000 * 3 },
  ];

  const tracks: Track[] = [
    {
      id: "sample_1",
      title: "Midnight Telemetry",
      artist: "Kaito Waves",
      album: "Quiet Frequencies",
      releaseYear: "2024",
      durationMs: 242000,
      isFavorite: true,
      notes: "Great opener for evening coding sessions.",
      folderIds: ["folder_night", "folder_focus"],
      dateAdded: now - 86400000 * 4,
      source: "manual",
      license: "Local Entry",
    },
    {
      id: "sample_2",
      title: "Glass Horizon",
      artist: "Sora & The Pines",
      album: "Northern Echoes",
      releaseYear: "2023",
      durationMs: 215000,
      isFavorite: true,
      notes: "Warm acoustic texture with soft synth pads.",
      folderIds: ["folder_focus"],
      dateAdded: now - 86400000 * 3,
      source: "manual",
      license: "Local Entry",
    },
    {
      id: "sample_3",
      title: "Harbor Lights",
      artist: "Elena Vance",
      album: "Static & Rain",
      releaseYear: "2025",
      durationMs: 198000,
      isFavorite: false,
      notes: "",
      folderIds: ["folder_night"],
      dateAdded: now - 86400000 * 2,
      source: "manual",
      license: "Local Entry",
    },
  ];

  const playlists: Playlist[] = [
    {
      id: "pl_sample_focus",
      name: "Evening Focus Mix",
      description: "A sample custom playlist to try reordering and CSV/JSON/M3U exports.",
      trackIds: ["sample_1", "sample_2"],
      createdAt: now - 86400000 * 4,
      updatedAt: now - 86400000,
    },
  ];

  return { folders, tracks, playlists };
}
