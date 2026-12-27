"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ListMusic,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  FileSpreadsheet,
  FileJson,
  FileAudio,
  GripVertical,
  Search,
  ExternalLink,
} from "lucide-react";
import { useSonora } from "@/components/SonoraProvider";
import { Artwork } from "@/components/Artwork";
import {
  exportPlaylistToCsv,
  exportPlaylistToJson,
  exportPlaylistToM3u,
} from "@/lib/export";
import { formatDuration, parseSpotifyReferenceUrl } from "@/lib/format";
import type { Track } from "@/types/music";

export default function PlaylistsPage() {
  const {
    playlists,
    tracks,
    downloads,
    createPlaylist,
    deletePlaylist,
    removeTrackFromPlaylist,
    reorderPlaylistTracks,
    toast,
  } = useSonora();

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newRefUrl, setNewRefUrl] = useState("");
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);

  const activePlaylist =
    playlists.find((p) => p.id === selectedId) ?? playlists[0] ?? null;

  const trackMap = new Map(tracks.map((t) => [t.id, t]));
  const activeTracks: Track[] = activePlaylist
    ? activePlaylist.trackIds.map((id) => trackMap.get(id)).filter((t): t is Track => Boolean(t))
    : [];

  async function handleCreatePlaylist(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    const parsed = newRefUrl.trim() ? parseSpotifyReferenceUrl(newRefUrl) : null;
    const refToSave = parsed ? parsed.originalUrl : newRefUrl.trim() || undefined;
    const pl = await createPlaylist(newName, newDesc, refToSave);
    setSelectedId(pl.id);
    setNewName("");
    setNewDesc("");
    setNewRefUrl("");
    setShowCreateForm(false);
    toast(`Created playlist "${pl.name}".`, "success");
  }

  async function moveTrack(index: number, direction: -1 | 1) {
    if (!activePlaylist) return;
    const target = index + direction;
    if (target < 0 || target >= activePlaylist.trackIds.length) return;
    const next = [...activePlaylist.trackIds];
    [next[index], next[target]] = [next[target], next[index]];
    await reorderPlaylistTracks(activePlaylist.id, next);
  }

  async function handleDrop(dropIndex: number) {
    if (dragIndex === null || dragIndex === dropIndex || !activePlaylist) {
      setDragIndex(null);
      return;
    }
    const next = [...activePlaylist.trackIds];
    const [moved] = next.splice(dragIndex, 1);
    next.splice(dropIndex, 0, moved);
    setDragIndex(null);
    await reorderPlaylistTracks(activePlaylist.id, next);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Playlists
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Create custom playlists, reorder songs, attach optional reference URLs, and
            export CSV, JSON, or M3U.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setShowCreateForm((v) => !v)}
            className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--accent-contrast)] hover:bg-[var(--accent-hover)] transition-colors"
          >
            <Plus className="h-4 w-4" />
            New Playlist
          </button>
          <Link
            href="/search"
            className="inline-flex items-center gap-2 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-strong)] px-4 py-2 text-sm font-medium text-white hover:bg-[var(--bg-hover)] transition-colors"
          >
            <Search className="h-4 w-4" />
            Discover Tracks
          </Link>
        </div>
      </div>

      {/* Create Custom Playlist Form */}
      {showCreateForm && (
        <form
          onSubmit={handleCreatePlaylist}
          className="rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-strong)] p-5 space-y-3"
        >
          <h2 className="text-sm font-semibold text-white">Create Custom Playlist</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Playlist name *"
              required
              className="rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[var(--accent)]"
            />
            <input
              type="text"
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              placeholder="Short description (optional)"
              className="rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[var(--accent)]"
            />
          </div>
          <input
            type="text"
            value={newRefUrl}
            onChange={(e) => setNewRefUrl(e.target.value)}
            placeholder="Optional reference URL (saved as text only — no external API calls)"
            className="w-full rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] px-3.5 py-2 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-[var(--accent)]"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              className="rounded-xl px-4 py-2 text-xs font-medium text-[var(--text-secondary)] hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-contrast)] hover:bg-[var(--accent-hover)]"
            >
              Create Playlist
            </button>
          </div>
        </form>
      )}

      {/* Playlists Master/Detail */}
      {playlists.length === 0 ? (
        <div className="rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] p-10 text-center">
          <ListMusic className="h-9 w-9 text-zinc-500 mx-auto mb-3" />
          <p className="text-base font-medium text-white">No playlists yet</p>
          <p className="text-sm text-[var(--text-secondary)] mt-1 max-w-md mx-auto">
            Create a custom playlist to organize saved tracks and export metadata to CSV,
            JSON, or M3U.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 space-y-2">
            {playlists.map((pl) => {
              const active = activePlaylist?.id === pl.id;
              return (
                <button
                  key={pl.id}
                  onClick={() => setSelectedId(pl.id)}
                  className={`w-full flex items-center gap-3 rounded-xl p-3 text-left transition-all border ${
                    active
                      ? "bg-[var(--bg-elevated)] border-[var(--accent)]/40"
                      : "bg-[var(--bg-secondary)] border-[var(--border-subtle)] hover:bg-[var(--bg-hover)]"
                  }`}
                >
                  <Artwork src={pl.coverUrl} alt={pl.name} size="md" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-white truncate">{pl.name}</p>
                    <p className="text-xs text-[var(--text-secondary)]">
                      {pl.trackIds.length} {pl.trackIds.length === 1 ? "song" : "songs"}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {activePlaylist && (
            <div className="lg:col-span-8 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] p-5 sm:p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-start gap-4 justify-between">
                <div className="flex items-start gap-4 min-w-0">
                  <Artwork src={activePlaylist.coverUrl} alt={activePlaylist.name} size="lg" />
                  <div className="min-w-0">
                    <span className="inline-block text-[10px] font-semibold uppercase tracking-wider text-[var(--accent)] mb-1">
                      Custom Playlist
                    </span>
                    <h2 className="text-xl font-bold text-white truncate">
                      {activePlaylist.name}
                    </h2>
                    {activePlaylist.description && (
                      <p className="text-xs text-[var(--text-secondary)] mt-1 line-clamp-2">
                        {activePlaylist.description}
                      </p>
                    )}
                    <p className="text-xs text-[var(--text-muted)] mt-1.5">
                      {activeTracks.length} {activeTracks.length === 1 ? "song" : "songs"}
                    </p>
                  </div>
                </div>

                <button
                  onClick={async () => {
                    await deletePlaylist(activePlaylist.id);
                    if (selectedId === activePlaylist.id) setSelectedId(null);
                    toast(`Deleted "${activePlaylist.name}".`, "info");
                  }}
                  className="self-start inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium text-rose-400 hover:bg-rose-500/10 transition-colors"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </button>
              </div>

              {/* Export Actions */}
              <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[var(--border-subtle)]">
                <span className="text-xs text-[var(--text-muted)] mr-1">Export as:</span>
                <button
                  onClick={() => {
                    exportPlaylistToCsv(activePlaylist, activeTracks);
                    toast("Exported playlist to CSV.", "success");
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-medium text-white hover:bg-[var(--bg-hover)] transition-colors"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5 text-[var(--accent)]" />
                  CSV
                </button>
                <button
                  onClick={() => {
                    exportPlaylistToJson(activePlaylist, activeTracks);
                    toast("Exported playlist to JSON.", "success");
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-medium text-white hover:bg-[var(--bg-hover)] transition-colors"
                >
                  <FileJson className="h-3.5 w-3.5 text-sky-400" />
                  JSON
                </button>
                <button
                  onClick={() => {
                    exportPlaylistToM3u(activePlaylist, activeTracks, downloads);
                    toast("Exported playlist to M3U.", "success");
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-medium text-white hover:bg-[var(--bg-hover)] transition-colors"
                >
                  <FileAudio className="h-3.5 w-3.5 text-amber-400" />
                  M3U
                </button>
                {activePlaylist.referenceUrl && (
                  <a
                    href={activePlaylist.referenceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-medium text-zinc-200 hover:text-[var(--accent)] ml-auto transition-colors"
                  >
                    Reference Link
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>

              {activeTracks.length === 0 ? (
                <div className="rounded-xl bg-[var(--bg-primary)]/50 border border-dashed border-[var(--border-subtle)] py-10 text-center">
                  <p className="text-sm text-[var(--text-secondary)]">
                    This playlist is empty. Add songs from Search Music or My Library.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-[var(--border-subtle)]">
                  {activeTracks.map((track, idx) => (
                    <div
                      key={track.id}
                      draggable
                      onDragStart={() => setDragIndex(idx)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => handleDrop(idx)}
                      className={`flex items-center gap-2.5 py-2.5 rounded-lg px-1.5 transition-colors ${
                        dragIndex === idx ? "opacity-50 bg-[var(--bg-hover)]" : ""
                      }`}
                    >
                      <span
                        className="text-zinc-600 cursor-grab active:cursor-grabbing hidden sm:block"
                        title="Drag to reorder"
                      >
                        <GripVertical className="h-4 w-4" />
                      </span>
                      <span className="text-xs text-[var(--text-muted)] w-5 text-right tabular-nums">
                        {idx + 1}
                      </span>
                      <Artwork src={track.albumArt} alt={track.album} size="sm" />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-white truncate">
                          {track.title}
                        </p>
                        <p className="text-xs text-[var(--text-secondary)] truncate">
                          {track.artist} • {track.album}
                        </p>
                      </div>
                      <span className="text-xs text-[var(--text-muted)] tabular-nums hidden sm:block">
                        {formatDuration(track.durationMs)}
                      </span>
                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          onClick={() => moveTrack(idx, -1)}
                          disabled={idx === 0}
                          className="p-1 rounded-md text-zinc-500 hover:text-white hover:bg-[var(--bg-hover)] disabled:opacity-25"
                          aria-label="Move up"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => moveTrack(idx, 1)}
                          disabled={idx === activeTracks.length - 1}
                          className="p-1 rounded-md text-zinc-500 hover:text-white hover:bg-[var(--bg-hover)] disabled:opacity-25"
                          aria-label="Move down"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => removeTrackFromPlaylist(activePlaylist.id, track.id)}
                          className="p-1 rounded-md text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10"
                          aria-label="Remove from playlist"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
