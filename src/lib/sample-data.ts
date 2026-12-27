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
      durationMs: 242000,
      isFavorite: true,
      notes: "Great opener for evening coding sessions.",
      folderIds: ["folder_night", "folder_focus"],
      dateAdded: now - 86400000 * 4,
      source: "manual",
      spotifyUrl: "https://open.spotify.com",
    },
    {
      id: "sample_2",
      title: "Glass Horizon",
      artist: "Sora & The Pines",
      album: "Northern Echoes",
      durationMs: 215000,
      isFavorite: true,
      notes: "Warm acoustic texture with soft synth pads.",
      folderIds: ["folder_focus"],
      dateAdded: now - 86400000 * 3,
      source: "manual",
      spotifyUrl: "https://open.spotify.com",
    },
    {
      id: "sample_3",
      title: "Harbor Lights",
      artist: "Elena Vance",
      album: "Static & Rain",
      durationMs: 198000,
      isFavorite: false,
      notes: "",
      folderIds: ["folder_night"],
      dateAdded: now - 86400000 * 2,
      source: "manual",
      spotifyUrl: "https://open.spotify.com",
    },
    {
      id: "sample_4",
      title: "Paper Planes in June",
      artist: "Mono Drift",
      album: "Analog Daydreams",
      durationMs: 268000,
      isFavorite: false,
      notes: "Sample reference track metadata.",
      folderIds: [],
      dateAdded: now - 86400000,
      source: "manual",
      spotifyUrl: "https://open.spotify.com",
    },
  ];

  const playlists: Playlist[] = [
    {
      id: "pl_sample_focus",
      name: "Evening Focus Mix",
      description: "A sample custom playlist to try reordering and CSV/JSON/M3U exports.",
      source: "custom",
      trackIds: ["sample_1", "sample_2", "sample_4"],
      createdAt: now - 86400000 * 4,
      updatedAt: now - 86400000,
    },
  ];

  return { folders, tracks, playlists };
}
