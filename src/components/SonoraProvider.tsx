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
import { buildSampleData } from "@/lib/sample-data";
import {
  createId,
  detectAudioFormat,
  mimeForFormat,
  parseArtistTitleFromFileName,
} from "@/lib/format";
import type {
  AppSettings,
  AudioFormat,
  DiscoveryTrack,
  Folder,
  LocalAudioFile,
  Playlist,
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

interface StartDownloadInput {
  url: string;
  fileName?: string;
  title?: string;
  artist?: string;
  format?: AudioFormat;
  sourceType?: "url" | "jamendo" | "archive";
  sourceLabel?: string;
  license?: string;
  albumArt?: string;
}

interface SonoraContextValue {
  isReady: boolean;
  tracks: Track[];
  playlists: Playlist[];
  folders: Folder[];
  downloads: LocalAudioFile[];
  settings: AppSettings;

  // Track actions
  addTrack: (track: Track) => Promise<Track>;
  saveDiscoveryTrack: (
    item: DiscoveryTrack,
    opts?: { favorite?: boolean }
  ) => Promise<Track>;
  updateTrack: (trackId: string, partial: Partial<Track>) => Promise<void>;
  toggleFavorite: (trackId: string) => Promise<void>;
  updateTrackNotes: (trackId: string, notes: string) => Promise<void>;
  toggleTrackFolder: (trackId: string, folderId: string) => Promise<void>;
  removeTrack: (trackId: string) => Promise<void>;

  // Folder actions
  createFolder: (name: string, color?: string) => Promise<Folder>;
  deleteFolder: (folderId: string) => Promise<void>;

  // Playlist actions
  createPlaylist: (
    name: string,
    description?: string,
    referenceUrl?: string
  ) => Promise<Playlist>;
  savePlaylist: (playlist: Playlist) => Promise<void>;
  deletePlaylist: (playlistId: string) => Promise<void>;
  addTrackToPlaylist: (playlistId: string, trackId: string) => Promise<void>;
  removeTrackFromPlaylist: (playlistId: string, trackId: string) => Promise<void>;
  reorderPlaylistTracks: (playlistId: string, newTrackIds: string[]) => Promise<void>;

  // Download actions
  saveDownloadRecord: (file: LocalAudioFile) => Promise<void>;
  startAuthorizedDownload: (input: StartDownloadInput) => Promise<LocalAudioFile | null>;
  cancelDownload: (id: string) => void;
  deleteDownloadRecord: (id: string) => Promise<void>;
  refreshData: () => Promise<void>;

  // Settings
  updateSettings: (partial: Partial<AppSettings>) => Promise<void>;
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

function readAudioDuration(blob: Blob): Promise<number | undefined> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(blob);
    const audio = document.createElement("audio");
    audio.preload = "metadata";
    const cleanup = () => {
      URL.revokeObjectURL(url);
      audio.src = "";
    };
    audio.onloadedmetadata = () => {
      const ms = Number.isFinite(audio.duration) ? Math.round(audio.duration * 1000) : undefined;
      cleanup();
      resolve(ms);
    };
    audio.onerror = () => {
      cleanup();
      resolve(undefined);
    };
    audio.src = url;
  });
}

export function SonoraProvider({ children }: { children: React.ReactNode }) {
  const [isReady, setIsReady] = useState(false);
  const [tracks, setTracks] = useState<Track[]>([]);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [folders, setFolders] = useState<Folder[]>([]);
  const [downloads, setDownloads] = useState<LocalAudioFile[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const abortControllersRef = useRef<Map<string, AbortController>>(new Map());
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
      setIsReady(true);
    })();
    return () => {
      active = false;
    };
  }, [refreshData]);

  useEffect(() => {
    if (typeof document === "undefined") return;
    document.documentElement.setAttribute("data-theme", settings.theme);
    document.documentElement.setAttribute("data-accent", settings.accent);
  }, [settings.theme, settings.accent]);

  useEffect(() => {
    return () => {
      if (player.objectUrl) URL.revokeObjectURL(player.objectUrl);
    };
  }, [player.objectUrl]);

  const addTrack = useCallback(async (track: Track) => {
    await db.putTrack(track);
    setTracks((prev) => {
      const next = prev.filter((t) => t.id !== track.id);
      return [track, ...next].sort((a, b) => b.dateAdded - a.dateAdded);
    });
    return track;
  }, []);

  const saveDiscoveryTrack = useCallback(
    async (item: DiscoveryTrack, opts?: { favorite?: boolean }) => {
      const existing = tracks.find((t) => t.id === item.id);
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
        id: item.id,
        title: item.title,
        artist: item.artist,
        album: item.album,
        albumArt: item.albumArt,
        releaseYear: item.releaseYear,
        durationMs: item.durationMs || 0,
        externalUrl: item.externalUrl,
        license: item.license,
        downloadable: item.downloadable,
        downloadUrl: item.downloadUrl,
        isFavorite: Boolean(opts?.favorite),
        notes: "",
        folderIds: [],
        dateAdded: Date.now(),
        source: item.provider,
      };

      await db.putTrack(newTrack);
      setTracks((prev) => [newTrack, ...prev]);
      return newTrack;
    },
    [tracks]
  );

  const updateTrack = useCallback(
    async (trackId: string, partial: Partial<Track>) => {
      const target = tracks.find((t) => t.id === trackId);
      if (!target) return;
      const updated: Track = { ...target, ...partial, id: target.id };
      await db.putTrack(updated);
      setTracks((prev) => prev.map((t) => (t.id === trackId ? updated : t)));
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
      await updateTrack(trackId, { notes });
    },
    [updateTrack]
  );

  const toggleTrackFolder = useCallback(
    async (trackId: string, folderId: string) => {
      const target = tracks.find((t) => t.id === trackId);
      if (!target) return;
      const hasFolder = target.folderIds.includes(folderId);
      const nextFolders = hasFolder
        ? target.folderIds.filter((id) => id !== folderId)
        : [...target.folderIds, folderId];
      await updateTrack(trackId, { folderIds: nextFolders });
    },
    [tracks, updateTrack]
  );

  const removeTrack = useCallback(
    async (trackId: string) => {
      await db.deleteTrack(trackId);
      setTracks((prev) => prev.filter((t) => t.id !== trackId));

      const affected = playlists.filter((p) => p.trackIds.includes(trackId));
      for (const pl of affected) {
        await db.putPlaylist({
          ...pl,
          trackIds: pl.trackIds.filter((id) => id !== trackId),
          updatedAt: Date.now(),
        });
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
        await db.putTrack({
          ...track,
          folderIds: track.folderIds.filter((id) => id !== folderId),
        });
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

  const createPlaylist = useCallback(
    async (name: string, description = "", referenceUrl?: string) => {
      const now = Date.now();
      const playlist: Playlist = {
        id: createId("pl"),
        name: name.trim(),
        description: description.trim(),
        referenceUrl: referenceUrl?.trim() || undefined,
        trackIds: [],
        createdAt: now,
        updatedAt: now,
      };
      await db.putPlaylist(playlist);
      setPlaylists((prev) => [playlist, ...prev]);
      return playlist;
    },
    []
  );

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

  const saveDownloadRecord = useCallback(async (file: LocalAudioFile) => {
    await db.putDownload(file);
    setDownloads((prev) => {
      const next = prev.filter((d) => d.id !== file.id);
      return [file, ...next].sort((a, b) => b.dateAdded - a.dateAdded);
    });
  }, []);

  const cancelDownload = useCallback((id: string) => {
    const controller = abortControllersRef.current.get(id);
    if (controller) {
      controller.abort();
      abortControllersRef.current.delete(id);
    }
  }, []);

  const startAuthorizedDownload = useCallback(
    async (input: StartDownloadInput): Promise<LocalAudioFile | null> => {
      const id = createId("dl");
      let guessedName = input.fileName || "audio-download.mp3";
      if (!input.fileName) {
        try {
          const u = new URL(input.url);
          const part = u.pathname.split("/").pop();
          if (part) guessedName = decodeURIComponent(part);
        } catch {
          // keep default
        }
      }

      const parsedMeta = parseArtistTitleFromFileName(guessedName);
      const format: AudioFormat =
        input.format ?? detectAudioFormat(guessedName) ?? settings.defaultAudioFormat;

      const controller = new AbortController();
      abortControllersRef.current.set(id, controller);

      const initial: LocalAudioFile = {
        id,
        fileName: guessedName,
        title: input.title || parsedMeta.title,
        artist: input.artist || parsedMeta.artist,
        format,
        sizeBytes: 0,
        receivedBytes: 0,
        progress: 0,
        mimeType: mimeForFormat(format),
        status: "downloading",
        sourceType: input.sourceType ?? "url",
        sourceLabel: input.sourceLabel ?? "Direct Authorized URL",
        sourceUrl: input.url,
        license: input.license,
        dateAdded: Date.now(),
      };

      setDownloads((prev) => [initial, ...prev]);

      try {
        const response = await fetch("/api/download", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url: input.url }),
          signal: controller.signal,
        });

        if (!response.ok) {
          const errData = (await response.json().catch(() => ({}))) as { error?: string };
          throw new Error(errData.error || `Download failed (HTTP ${response.status}).`);
        }

        const totalLength = Number(response.headers.get("Content-Length") || "0");
        const contentType = response.headers.get("Content-Type") || mimeForFormat(format);
        const headerName = response.headers.get("X-Sonora-Filename") || guessedName;
        const resolvedFormat =
          input.format ?? detectAudioFormat(headerName, contentType) ?? format;

        let blob: Blob;
        if (response.body) {
          const reader = response.body.getReader();
          const chunks: Uint8Array[] = [];
          let received = 0;

          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            if (value) {
              chunks.push(value);
              received += value.byteLength;
              const progress =
                totalLength > 0 ? Math.min(99, Math.round((received / totalLength) * 100)) : 50;
              setDownloads((prev) =>
                prev.map((d) =>
                  d.id === id
                    ? { ...d, receivedBytes: received, sizeBytes: totalLength || received, progress }
                    : d
                )
              );
            }
          }
          blob = new Blob(chunks as BlobPart[], { type: contentType });
        } else {
          blob = await response.blob();
        }

        const durationMs = await readAudioDuration(blob);
        const finalRecord: LocalAudioFile = {
          ...initial,
          fileName: headerName,
          format: resolvedFormat,
          sizeBytes: blob.size,
          receivedBytes: blob.size,
          progress: 100,
          mimeType: contentType,
          status: "completed",
          durationMs,
          blob,
          errorMessage: undefined,
        };

        await saveDownloadRecord(finalRecord);
        toast(`Downloaded "${headerName}".`, "success");
        return finalRecord;
      } catch (err) {
        if ((err as { name?: string })?.name === "AbortError") {
          const cancelled: LocalAudioFile = {
            ...initial,
            status: "cancelled",
            errorMessage: "Download cancelled by user.",
          };
          await saveDownloadRecord(cancelled);
          toast(`Cancelled "${guessedName}".`, "info");
          return cancelled;
        }
        const message = err instanceof Error ? err.message : "Download failed.";
        const failed: LocalAudioFile = {
          ...initial,
          status: "failed",
          errorMessage: message,
        };
        await saveDownloadRecord(failed);
        toast(message, "error");
        return failed;
      } finally {
        abortControllersRef.current.delete(id);
      }
    },
    [saveDownloadRecord, settings.defaultAudioFormat, toast]
  );

  const deleteDownloadRecord = useCallback(
    async (id: string) => {
      cancelDownload(id);
      await db.deleteDownload(id);
      setDownloads((prev) => prev.filter((d) => d.id !== id));
      if (player.file?.id === id) {
        if (audioRef.current) audioRef.current.pause();
        if (player.objectUrl) URL.revokeObjectURL(player.objectUrl);
        setPlayer({ file: null, objectUrl: null, isPlaying: false, currentTime: 0, duration: 0 });
      }
    },
    [cancelDownload, player]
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
    setTracks([]);
    setPlaylists([]);
    setFolders([]);
    setDownloads([]);
    setSettings(DEFAULT_SETTINGS);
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
    toast("Sample library entries added.", "success");
  }, [refreshData, toast]);

  const restoreBackup = useCallback(
    async (payload: { tracks?: Track[]; playlists?: Playlist[]; folders?: Folder[] }) => {
      if (Array.isArray(payload.folders)) {
        for (const f of payload.folders) await db.putFolder(f);
      }
      if (Array.isArray(payload.tracks)) await db.putTracks(payload.tracks);
      if (Array.isArray(payload.playlists)) await db.putPlaylists(payload.playlists);
      await refreshData();
      toast("Backup restored to your local library.", "success");
    },
    [refreshData, toast]
  );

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
      if (player.objectUrl) URL.revokeObjectURL(player.objectUrl);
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
    if (player.objectUrl) URL.revokeObjectURL(player.objectUrl);
    setPlayer({ file: null, objectUrl: null, isPlaying: false, currentTime: 0, duration: 0 });
  }, [player.objectUrl]);

  const value = useMemo<SonoraContextValue>(
    () => ({
      isReady,
      tracks,
      playlists,
      folders,
      downloads,
      settings,
      addTrack,
      saveDiscoveryTrack,
      updateTrack,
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
      saveDownloadRecord,
      startAuthorizedDownload,
      cancelDownload,
      deleteDownloadRecord,
      refreshData,
      updateSettings,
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
      addTrack,
      saveDiscoveryTrack,
      updateTrack,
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
      saveDownloadRecord,
      startAuthorizedDownload,
      cancelDownload,
      deleteDownloadRecord,
      refreshData,
      updateSettings,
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

      <div
        className="fixed top-4 right-4 z-[100] flex flex-col gap-2 pointer-events-none max-w-sm w-full px-4 sm:px-0"
        aria-live="polite"
      >
        {toasts.map((item) => (
          <div
            key={item.id}
            className="pointer-events-auto flex items-start gap-2.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-strong)] px-3.5 py-3 shadow-2xl text-sm text-white"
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
