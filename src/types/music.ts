export type AudioFormat = "MP3" | "WAV" | "FLAC" | "M4A";

export type TrackSource = "spotify" | "local" | "manual";

export interface Track {
  id: string;
  spotifyId?: string;
  title: string;
  artist: string;
  album: string;
  albumArt?: string;
  durationMs: number;
  spotifyUrl?: string;
  isFavorite: boolean;
  notes: string;
  folderIds: string[];
  dateAdded: number;
  source: TrackSource;
  localFileId?: string;
}

export interface Playlist {
  id: string;
  name: string;
  description: string;
  coverUrl?: string;
  source: "custom" | "spotify";
  spotifyId?: string;
  spotifyUrl?: string;
  ownerName?: string;
  trackIds: string[];
  createdAt: number;
  updatedAt: number;
}

export interface Folder {
  id: string;
  name: string;
  color: string;
  createdAt: number;
}

export type DownloadStatus = "completed" | "downloading" | "failed";

export interface LocalAudioFile {
  id: string;
  fileName: string;
  title: string;
  artist: string;
  format: AudioFormat;
  sizeBytes: number;
  mimeType: string;
  status: DownloadStatus;
  sourceType: "upload" | "url";
  sourceUrl?: string;
  errorMessage?: string;
  durationMs?: number;
  dateAdded: number;
  blob?: Blob;
}

export type ThemeMode = "dark" | "midnight";
export type AccentOption = "green" | "coral" | "blue" | "amber";
export type TrackSortOption = "dateAdded" | "title" | "artist";

export interface AppSettings {
  theme: ThemeMode;
  accent: AccentOption;
  defaultSort: TrackSortOption;
  displayName: string;
}

export interface SpotifyUserProfile {
  id: string;
  display_name: string | null;
  email?: string;
  images?: Array<{ url: string; height: number | null; width: number | null }>;
  external_urls?: { spotify?: string };
  product?: string;
}

export interface SpotifySession {
  accessToken: string;
  refreshToken?: string;
  expiresAt: number;
  tokenType: string;
  scope: string;
  user?: SpotifyUserProfile;
}

export interface SpotifyTrackItem {
  id: string;
  name: string;
  duration_ms: number;
  external_urls: { spotify: string };
  artists: Array<{ id: string; name: string }>;
  album: {
    id: string;
    name: string;
    release_date?: string;
    images: Array<{ url: string; width: number | null; height: number | null }>;
  };
}

export interface SpotifyPlaylistSummary {
  id: string;
  name: string;
  description: string | null;
  images: Array<{ url: string; width: number | null; height: number | null }> | null;
  external_urls: { spotify: string };
  owner: { display_name?: string; id: string };
  tracks?: { total: number };
  items?: { total: number };
  public?: boolean | null;
}

export type SearchFilter = "all" | "track" | "artist" | "album";
