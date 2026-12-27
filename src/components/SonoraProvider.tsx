"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { db, DEFAULT_SETTINGS } from "@/lib/db";
import {
  clearStoredSession,
  getStoredSession,
  isSessionExpired,
  saveStoredSession,
  startSpotifyLogin,
} from "@/lib/spotify";
import { buildSampleData } from "@/lib/sample-data";
import { createId } from "@/lib/format";
import type {
  AppSettings,
  Folder,
  LocalAudioFile,
  Playlist,
  SpotifySession,
  SpotifyTrackItem,
  Track,
} from "@/types/music";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";

type ToastType = "success" | "error" | "info";

interface ToastItem {
  id: string;
  message: string;
  type: ToastType;
}

interface PlayerState {
  file: LocalAudioFile | null;
  objectUrl: string | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
}

interface SonoraContextValue {
  isReady: boolean;
  tracks: Track[];
  playlists: Playlist[];
  folders: Folder[];
  downloads: LocalAudioFile[];
  settings: AppSettings;
  spotifySession: SpotifySession | null;
  isSpotifyConnected: boolean;
  isSpotifyExpired: boolean;

  // Track actions
  addTrack: (track: Track) => Promise<Track>;
  addSpotifyTrack: (item: SpotifyTrackItem, opts?: { favorite?: boolean }) => Promise<Track>;
  toggleFavorite: (trackId: string) => Promise<void>;
  updateTrackNotes: (trackId: string, notes: string) => Promise<void>;
  toggleTrackFolder: (trackId: string, folderId: string) => Promise<void>;
  removeTrack: (trackId: string) => Promise<void>;

  // Folder actions
  createFolder: (name: string, color?: string) => Promise<Folder>;
  deleteFolder: (folderId: string) => Promise<void>;

  // Playlist actions
  createPlaylist: (name: string, description?: string) => Promise<Playlist>;
  savePlaylist: (playlist: Playlist) => Promise<void>;
  deletePlaylist: (playlistId: string) => Promise<void>;
  addTrackToPlaylist: (playlistId: string, trackId: string) => Promise<void>;
  removeTrackFromPlaylist: (playlistId: string, trackId: string) => Promise<void>;
  reorderPlaylistTracks: (playlistId: string, newTrackIds: string[]) => Promise<void>;
  importSpotifyPlaylistBundle: (playlist: Playlist, newTracks: Track[]) => Promise<void>;

  // Download actions
  saveDownloadRecord: (file: LocalAudioFile) => Promise<void>;
  deleteDownloadRecord: (id: string) => Promise<void>;
  refreshData: () => Promise<void>;

  // Settings & Session
  updateSettings: (partial: Partial<AppSettings>) => Promise<void>;
  setSpotifySession: (session: SpotifySession | null) => void;
  connectSpotify: () => Promise<void>;
  disconnectSpotify: () => void;
  clearLibraryCache: () => Promise<void>;
  loadSampleLibrary: () => Promise<void>;
  restoreBackup: (payload: {
    tracks?: Track[];
    playlists?: Playlist[];
    folders?: Folder[];
  }) => Promise<void>;

  // Toasts
  toast: (message: string, type?: ToastType) => void;

  // Local audio player
  player: PlayerState;
  playLocalFile: (file: LocalAudioFile) => void;
  togglePlayPause: () => void;
  seekTo: (time: number) => void;
  closePlayer: () => void;
}

const SonoraContext = createContext<SonoraContextValue | null>(null);

export function SonoraProvider({ children }: { children: React.ReactNode }) {
  const [isReady, setIsReady] = useState(false);
  const [tracks, setTracks] = useState<Track[]>([]);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [folders, setFolders] = useState<Folder[]>([]);
  const [downloads, setDownloads] = useState<LocalAudioFile[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [spotifySession, setSpotifySessionState] = useState<SpotifySession | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [player, setPlayer] = useState<PlayerState>({
    file: null,
    objectUrl: null,
    isPlaying: false,
    currentTime: 0,
    duration: 0,
  });

  const toast = useCallback((message: string, type: ToastType = "info") => {
    const id = createId("toast");
    setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4200);
  }, []);

  const refreshData = useCallback(async () => {
    try {
      const [loadedTracks, loadedPlaylists, loadedFolders, loadedDownloads, loadedSettings] =
        await Promise.all([
          db.getAllTracks(),
          db.getAllPlaylists(),
          db.getAllFolders(),
          db.getAllDownloads(),
          db.getSettings(),
        ]);

      setTracks(loadedTracks.sort((a, b) => b.dateAdded - a.dateAdded));
      setPlaylists(loadedPlaylists.sort((a, b) => b.updatedAt - a.updatedAt));
      setFolders(loadedFolders.sort((a, b) => a.createdAt - b.createdAt));
      setDownloads(loadedDownloads.sort((a, b) => b.dateAdded - a.dateAdded));
      setSettings(loadedSettings);
    } catch {
      // keep defaults if IndexedDB blocked
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      await refreshData();
      if (!active) return;
      const stored = getStoredSession();
      setSpotifySessionState(stored);
      setIsReady(true);
    })();
    return () => {
      active = false;
    };
  }, [refreshData]);

  // Apply theme and accent attributes to <html>
  useEffect(() => {
    if (typeof document === "undefined") return;
    document.documentElement.setAttribute("data-theme", settings.theme);
    document.documentElement.setAttribute("data-accent", settings.accent);
  }, [settings.theme, settings.accent]);

  // Clean up object URLs on unmount
  useEffect(() => {
    return () => {
      if (player.objectUrl) {
        URL.revokeObjectURL(player.objectUrl);
      }
    };
  }, [player.objectUrl]);

  const setSpotifySession = useCallback((session: SpotifySession | null) => {
    setSpotifySessionState(session);
    if (session) saveStoredSession(session);
    else clearStoredSession();
  }, []);

  const connectSpotify = useCallback(async () => {
    try {
      await startSpotifyLogin();
    } catch (err) {
      toast(
        err instanceof Error ? err.message : "Could not start Spotify authorization.",
        "error"
      );
      throw err;
    }
  }, [toast]);

  const disconnectSpotify = useCallback(() => {
    clearStoredSession();
    setSpotifySessionState(null);
    toast("Disconnected from Spotify.", "info");
  }, [toast]);

  const addTrack = useCallback(async (track: Track) => {
    await db.putTrack(track);
    setTracks((prev) => {
      const next = prev.filter((t) => t.id !== track.id);
      return [track, ...next].sort((a, b) => b.dateAdded - a.dateAdded);
    });
    return track;
  }, []);

  const addSpotifyTrack = useCallback(
    async (item: SpotifyTrackItem, opts?: { favorite?: boolean }) => {
      const existing = tracks.find((t) => t.spotifyId === item.id);
      if (existing) {
        if (opts?.favorite && !existing.isFavorite) {
          const updated: Track = { ...existing, isFavorite: true };
          await db.putTrack(updated);
          setTracks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
          return updated;
        }
        return existing;
      }

      const newTrack: Track = {
        id: `sp_${item.id}`,
        spotifyId: item.id,
        title: item.name,
        artist: item.artists.map((a) => a.name).join(", "),
        album: item.album?.name ?? "Unknown Album",
        albumArt: item.album?.images?.[0]?.url ?? item.album?.images?.[1]?.url,
        durationMs: item.duration_ms || 0,
        spotifyUrl: item.external_urls?.spotify,
        isFavorite: Boolean(opts?.favorite),
        notes: "",
        folderIds: [],
        dateAdded: Date.now(),
        source: "spotify",
      };

      await db.putTrack(newTrack);
      setTracks((prev) => [newTrack, ...prev]);
      return newTrack;
    },
    [tracks]
  );

  const toggleFavorite = useCallback(
    async (trackId: string) => {
      const target = tracks.find((t) => t.id === trackId);
      if (!target) return;
      const updated: Track = { ...target, isFavorite: !target.isFavorite };
      await db.putTrack(updated);
      setTracks((prev) => prev.map((t) => (t.id === trackId ? updated : t)));
    },
    [tracks]
  );

  const updateTrackNotes = useCallback(
    async (trackId: string, notes: string) => {
      const target = tracks.find((t) => t.id === trackId);
      if (!target) return;
      const updated: Track = { ...target, notes };
      await db.putTrack(updated);
      setTracks((prev) => prev.map((t) => (t.id === trackId ? updated : t)));
    },
    [tracks]
  );

  const toggleTrackFolder = useCallback(
    async (trackId: string, folderId: string) => {
      const target = tracks.find((t) => t.id === trackId);
      if (!target) return;
      const hasFolder = target.folderIds.includes(folderId);
      const nextFolders = hasFolder
        ? target.folderIds.filter((id) => id !== folderId)
        : [...target.folderIds, folderId];
      const updated: Track = { ...target, folderIds: nextFolders };
      await db.putTrack(updated);
      setTracks((prev) => prev.map((t) => (t.id === trackId ? updated : t)));
    },
    [tracks]
  );

  const removeTrack = useCallback(
    async (trackId: string) => {
      await db.deleteTrack(trackId);
      setTracks((prev) => prev.filter((t) => t.id !== trackId));

      // Also remove reference from playlists
      const affected = playlists.filter((p) => p.trackIds.includes(trackId));
      for (const pl of affected) {
        const updated: Playlist = {
          ...pl,
          trackIds: pl.trackIds.filter((id) => id !== trackId),
          updatedAt: Date.now(),
        };
        await db.putPlaylist(updated);
      }
      if (affected.length > 0) {
        setPlaylists((prev) =>
          prev.map((p) =>
            p.trackIds.includes(trackId)
              ? { ...p, trackIds: p.trackIds.filter((id) => id !== trackId), updatedAt: Date.now() }
              : p
          )
        );
      }
    },
    [playlists]
  );

  const createFolder = useCallback(async (name: string, color = "#1DB954") => {
    const folder: Folder = {
      id: createId("folder"),
      name: name.trim(),
      color,
      createdAt: Date.now(),
    };
    await db.putFolder(folder);
    setFolders((prev) => [...prev, folder]);
    return folder;
  }, []);

  const deleteFolder = useCallback(
    async (folderId: string) => {
      await db.deleteFolder(folderId);
      setFolders((prev) => prev.filter((f) => f.id !== folderId));
      const affected = tracks.filter((t) => t.folderIds.includes(folderId));
      for (const track of affected) {
        const updated: Track = {
          ...track,
          folderIds: track.folderIds.filter((id) => id !== folderId),
        };
        await db.putTrack(updated);
      }
      if (affected.length > 0) {
        setTracks((prev) =>
          prev.map((t) =>
            t.folderIds.includes(folderId)
              ? { ...t, folderIds: t.folderIds.filter((id) => id !== folderId) }
              : t
          )
        );
      }
    },
    [tracks]
  );

  const createPlaylist = useCallback(async (name: string, description = "") => {
    const now = Date.now();
    const playlist: Playlist = {
      id: createId("pl"),
      name: name.trim(),
      description: description.trim(),
      source: "custom",
      trackIds: [],
      createdAt: now,
      updatedAt: now,
    };
    await db.putPlaylist(playlist);
    setPlaylists((prev) => [playlist, ...prev]);
    return playlist;
  }, []);

  const savePlaylist = useCallback(async (playlist: Playlist) => {
    await db.putPlaylist(playlist);
    setPlaylists((prev) => {
      const next = prev.filter((p) => p.id !== playlist.id);
      return [playlist, ...next].sort((a, b) => b.updatedAt - a.updatedAt);
    });
  }, []);

  const deletePlaylist = useCallback(async (playlistId: string) => {
    await db.deletePlaylist(playlistId);
    setPlaylists((prev) => prev.filter((p) => p.id !== playlistId));
  }, []);

  const addTrackToPlaylist = useCallback(
    async (playlistId: string, trackId: string) => {
      const pl = playlists.find((p) => p.id === playlistId);
      if (!pl) return;
      if (pl.trackIds.includes(trackId)) {
        toast(`Already in "${pl.name}"`, "info");
        return;
      }
      const updated: Playlist = {
        ...pl,
        trackIds: [...pl.trackIds, trackId],
        updatedAt: Date.now(),
      };
      await db.putPlaylist(updated);
      setPlaylists((prev) => prev.map((p) => (p.id === playlistId ? updated : p)));
      toast(`Added to "${pl.name}"`, "success");
    },
    [playlists, toast]
  );

  const removeTrackFromPlaylist = useCallback(
    async (playlistId: string, trackId: string) => {
      const pl = playlists.find((p) => p.id === playlistId);
      if (!pl) return;
      const updated: Playlist = {
        ...pl,
        trackIds: pl.trackIds.filter((id) => id !== trackId),
        updatedAt: Date.now(),
      };
      await db.putPlaylist(updated);
      setPlaylists((prev) => prev.map((p) => (p.id === playlistId ? updated : p)));
    },
    [playlists]
  );

  const reorderPlaylistTracks = useCallback(
    async (playlistId: string, newTrackIds: string[]) => {
      const pl = playlists.find((p) => p.id === playlistId);
      if (!pl) return;
      const updated: Playlist = {
        ...pl,
        trackIds: newTrackIds,
        updatedAt: Date.now(),
      };
      await db.putPlaylist(updated);
      setPlaylists((prev) => prev.map((p) => (p.id === playlistId ? updated : p)));
    },
    [playlists]
  );

  const importSpotifyPlaylistBundle = useCallback(
    async (playlist: Playlist, newTracks: Track[]) => {
      // Preserve existing user notes/favorites if tracks already exist
      const existingMap = new Map(tracks.map((t) => [t.id, t]));
      const mergedTracks: Track[] = newTracks.map((t) => {
        const prev = existingMap.get(t.id);
        return prev
          ? {
              ...t,
              isFavorite: prev.isFavorite,
              notes: prev.notes,
              folderIds: prev.folderIds,
              dateAdded: prev.dateAdded,
            }
          : t;
      });

      await db.putTracks(mergedTracks);
      await db.putPlaylist(playlist);

      const mergedTrackMap = new Map(tracks.map((t) => [t.id, t]));
      for (const t of mergedTracks) {
        mergedTrackMap.set(t.id, t);
      }
      setTracks(Array.from(mergedTrackMap.values()).sort((a, b) => b.dateAdded - a.dateAdded));
      setPlaylists((prev) =>
        [playlist, ...prev.filter((p) => p.id !== playlist.id)].sort(
          (a, b) => b.updatedAt - a.updatedAt
        )
      );
    },
    [tracks]
  );

  const saveDownloadRecord = useCallback(async (file: LocalAudioFile) => {
    await db.putDownload(file);
    setDownloads((prev) => {
      const next = prev.filter((d) => d.id !== file.id);
      return [file, ...next].sort((a, b) => b.dateAdded - a.dateAdded);
    });
  }, []);

  const deleteDownloadRecord = useCallback(
    async (id: string) => {
      await db.deleteDownload(id);
      setDownloads((prev) => prev.filter((d) => d.id !== id));
      if (player.file?.id === id) {
        if (audioRef.current) {
          audioRef.current.pause();
        }
        if (player.objectUrl) URL.revokeObjectURL(player.objectUrl);
        setPlayer({ file: null, objectUrl: null, isPlaying: false, currentTime: 0, duration: 0 });
      }
    },
    [player]
  );

  const updateSettings = useCallback(
    async (partial: Partial<AppSettings>) => {
      const next: AppSettings = { ...settings, ...partial };
      setSettings(next);
      await db.saveSettings(next);
    },
    [settings]
  );

  const clearLibraryCache = useCallback(async () => {
    await db.clearAll();
    clearStoredSession();
    setTracks([]);
    setPlaylists([]);
    setFolders([]);
    setDownloads([]);
    setSettings(DEFAULT_SETTINGS);
    setSpotifySessionState(null);
    if (player.objectUrl) URL.revokeObjectURL(player.objectUrl);
    setPlayer({ file: null, objectUrl: null, isPlaying: false, currentTime: 0, duration: 0 });
    toast("Local library and cache cleared.", "success");
  }, [player.objectUrl, toast]);

  const loadSampleLibrary = useCallback(async () => {
    const sample = buildSampleData();
    await Promise.all([
      ...sample.folders.map((f) => db.putFolder(f)),
      db.putTracks(sample.tracks),
      db.putPlaylists(sample.playlists),
    ]);
    await refreshData();
    toast("Sample library loaded. Explore, reorder, or clear anytime in Settings.", "success");
  }, [refreshData, toast]);

  const restoreBackup = useCallback(
    async (payload: { tracks?: Track[]; playlists?: Playlist[]; folders?: Folder[] }) => {
      if (Array.isArray(payload.folders)) {
        for (const f of payload.folders) await db.putFolder(f);
      }
      if (Array.isArray(payload.tracks)) {
        await db.putTracks(payload.tracks);
      }
      if (Array.isArray(payload.playlists)) {
        await db.putPlaylists(payload.playlists);
      }
      await refreshData();
      toast("Backup restored to your local library.", "success");
    },
    [refreshData, toast]
  );

  // Local audio player controls
  const playLocalFile = useCallback(
    (file: LocalAudioFile) => {
      if (!file.blob) {
        toast("No local audio data available for this record.", "error");
        return;
      }
      if (player.file?.id === file.id && audioRef.current) {
        if (audioRef.current.paused) {
          audioRef.current.play().catch(() => {});
          setPlayer((p) => ({ ...p, isPlaying: true }));
        } else {
          audioRef.current.pause();
          setPlayer((p) => ({ ...p, isPlaying: false }));
        }
        return;
      }

      if (player.objectUrl) {
        URL.revokeObjectURL(player.objectUrl);
      }
      const nextUrl = URL.createObjectURL(file.blob);
      setPlayer({
        file,
        objectUrl: nextUrl,
        isPlaying: true,
        currentTime: 0,
        duration: (file.durationMs || 0) / 1000,
      });
      window.setTimeout(() => {
        if (audioRef.current) {
          audioRef.current.src = nextUrl;
          audioRef.current.play().catch(() => {});
        }
      }, 20);
    },
    [player, toast]
  );

  const togglePlayPause = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !player.file) return;
    if (audio.paused) {
      audio.play().catch(() => {});
      setPlayer((p) => ({ ...p, isPlaying: true }));
    } else {
      audio.pause();
      setPlayer((p) => ({ ...p, isPlaying: false }));
    }
  }, [player.file]);

  const seekTo = useCallback((time: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = time;
    setPlayer((p) => ({ ...p, currentTime: time }));
  }, []);

  const closePlayer = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = "";
    }
    if (player.objectUrl) {
      URL.revokeObjectURL(player.objectUrl);
    }
    setPlayer({ file: null, objectUrl: null, isPlaying: false, currentTime: 0, duration: 0 });
  }, [player.objectUrl]);

  const isSpotifyConnected = Boolean(spotifySession && !isSessionExpired(spotifySession));
  const isSpotifyExpired = Boolean(
    spotifySession && isSessionExpired(spotifySession) && !spotifySession.refreshToken
  );

  const value = useMemo<SonoraContextValue>(
    () => ({
      isReady,
      tracks,
      playlists,
      folders,
      downloads,
      settings,
      spotifySession,
      isSpotifyConnected,
      isSpotifyExpired,
      addTrack,
      addSpotifyTrack,
      toggleFavorite,
      updateTrackNotes,
      toggleTrackFolder,
      removeTrack,
      createFolder,
      deleteFolder,
      createPlaylist,
      savePlaylist,
      deletePlaylist,
      addTrackToPlaylist,
      removeTrackFromPlaylist,
      reorderPlaylistTracks,
      importSpotifyPlaylistBundle,
      saveDownloadRecord,
      deleteDownloadRecord,
      refreshData,
      updateSettings,
      setSpotifySession,
      connectSpotify,
      disconnectSpotify,
      clearLibraryCache,
      loadSampleLibrary,
      restoreBackup,
      toast,
      player,
      playLocalFile,
      togglePlayPause,
      seekTo,
      closePlayer,
    }),
    [
      isReady,
      tracks,
      playlists,
      folders,
      downloads,
      settings,
      spotifySession,
      isSpotifyConnected,
      isSpotifyExpired,
      addTrack,
      addSpotifyTrack,
      toggleFavorite,
      updateTrackNotes,
      toggleTrackFolder,
      removeTrack,
      createFolder,
      deleteFolder,
      createPlaylist,
      savePlaylist,
      deletePlaylist,
      addTrackToPlaylist,
      removeTrackFromPlaylist,
      reorderPlaylistTracks,
      importSpotifyPlaylistBundle,
      saveDownloadRecord,
      deleteDownloadRecord,
      refreshData,
      updateSettings,
      setSpotifySession,
      connectSpotify,
      disconnectSpotify,
      clearLibraryCache,
      loadSampleLibrary,
      restoreBackup,
      toast,
      player,
      playLocalFile,
      togglePlayPause,
      seekTo,
      closePlayer,
    ]
  );

  return (
    <SonoraContext.Provider value={value}>
      {children}

      {/* Hidden HTML5 audio element for authorized local file playback */}
      <audio
        ref={audioRef}
        onTimeUpdate={(e) =>
          setPlayer((p) => ({ ...p, currentTime: e.currentTarget.currentTime }))
        }
        onLoadedMetadata={(e) =>
          setPlayer((p) => ({ ...p, duration: e.currentTarget.duration || p.duration }))
        }
        onEnded={() => setPlayer((p) => ({ ...p, isPlaying: false, currentTime: 0 }))}
        onPause={() => setPlayer((p) => ({ ...p, isPlaying: false }))}
        onPlay={() => setPlayer((p) => ({ ...p, isPlaying: true }))}
      />

      {/* Toast stack */}
      <div
        className="fixed top-4 right-4 z-[100] flex flex-col gap-2 pointer-events-none max-w-sm w-full px-4 sm:px-0"
        aria-live="polite"
      >
        {toasts.map((item) => (
          <div
            key={item.id}
            className="pointer-events-auto flex items-start gap-2.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-strong)] px-3.5 py-3 shadow-2xl text-sm text-white animate-in fade-in slide-in-from-top-2"
          >
            {item.type === "success" && (
              <CheckCircle2 className="h-4 w-4 text-[var(--accent)] shrink-0 mt-0.5" />
            )}
            {item.type === "error" && (
              <AlertCircle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
            )}
            {item.type === "info" && (
              <Info className="h-4 w-4 text-sky-400 shrink-0 mt-0.5" />
            )}
            <p className="flex-1 leading-snug text-zinc-100">{item.message}</p>
            <button
              onClick={() => setToasts((prev) => prev.filter((t) => t.id !== item.id))}
              className="text-zinc-400 hover:text-white transition-colors"
              aria-label="Dismiss notification"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </SonoraContext.Provider>
  );
}

export function useSonora(): SonoraContextValue {
  const ctx = useContext(SonoraContext);
  if (!ctx) {
    throw new Error("useSonora must be used inside SonoraProvider");
  }
  return ctx;
}
