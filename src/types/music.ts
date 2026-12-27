export type AudioFormat = "MP3" | "WAV" | "FLAC" | "M4A" | "OGG";

export type TrackSource =
  | "musicbrainz"
  | "jamendo"
  | "archive"
  | "youtube"
  | "local"
  | "manual";

export type ProviderFilter = "all" | "jamendo" | "archive" | "youtube" | "metadata";

export type SearchFilter = "all" | "track" | "artist" | "album";

export interface Track {
  id: string;
  title: string;
  artist: string;
  album: string;
  albumArt?: string;
  releaseYear?: string;
  durationMs: number;
  externalUrl?: string;
  license?: string;
  downloadUrl?: string;
  downloadable?: boolean;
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
  referenceUrl?: string;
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

export type DownloadStatus = "completed" | "downloading" | "failed" | "cancelled";

export interface LocalAudioFile {
  id: string;
  fileName: string;
  title: string;
  artist: string;
  format: AudioFormat;
  sizeBytes: number;
  receivedBytes?: number;
  progress?: number;
  mimeType: string;
  status: DownloadStatus;
  sourceType: "upload" | "url" | "jamendo" | "archive";
  sourceLabel?: string;
  sourceUrl?: string;
  license?: string;
  errorMessage?: string;
  durationMs?: number;
  dateAdded: number;
  blob?: Blob;
}

export type ThemeMode = "dark" | "midnight";
export type AccentOption = "green" | "coral" | "blue" | "amber";
export type TrackSortOption = "dateAdded" | "title" | "artist" | "album";

export interface AppSettings {
  theme: ThemeMode;
  accent: AccentOption;
  defaultSort: TrackSortOption;
  displayName: string;
  defaultAudioFormat: AudioFormat;
  enabledSources: {
    musicbrainz: boolean;
    jamendo: boolean;
    archive: boolean;
  };
  autoSaveDownloadedToLibrary: boolean;
}

export interface DiscoveryTrack {
  id: string;
  provider: "musicbrainz" | "jamendo" | "archive" | "youtube";
  providerLabel: string;
  title: string;
  artist: string;
  album: string;
  releaseYear?: string;
  durationMs: number;
  albumArt?: string;
  externalUrl?: string;
  license: string;
  videoCategory?: string;
  downloadable: boolean;
  downloadUrl?: string;
  downloadFormat?: AudioFormat;
  fileSizeBytes?: number;
  audioNote: string;
}

export interface ProviderStatus {
  provider: "musicbrainz" | "jamendo" | "archive" | "youtube";
  label: string;
  ok: boolean;
  count: number;
  message?: string;
}

export interface UnifiedSearchResponse {
  query: string;
  filter: SearchFilter;
  source: ProviderFilter;
  page: number;
  pageSize: number;
  results: DiscoveryTrack[];
  providers: ProviderStatus[];
  hasMore: boolean;
}

export interface ParsedSpotifyLink {
  type: "track" | "playlist" | "album" | "artist";
  id: string;
  originalUrl: string;
}
