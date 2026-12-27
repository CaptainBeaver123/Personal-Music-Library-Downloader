"use client";

import { useState } from "react";
import { ListMusic, Plus, X } from "lucide-react";
import { useSonora } from "@/components/SonoraProvider";

interface AddToPlaylistModalProps {
  trackId: string | null;
  trackTitle?: string;
  onClose: () => void;
}

export function AddToPlaylistModal({ trackId, trackTitle, onClose }: AddToPlaylistModalProps) {
  const { playlists, addTrackToPlaylist, createPlaylist } = useSonora();
  const [newName, setNewName] = useState("");
  const [creating, setCreating] = useState(false);

  if (!trackId) return null;

  const customPlaylists = playlists;

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim() || !trackId) return;
    setCreating(true);
    try {
      const pl = await createPlaylist(newName.trim());
      await addTrackToPlaylist(pl.id, trackId);
      setNewName("");
      onClose();
    } finally {
      setCreating(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-strong)] p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            <h2 className="text-base font-semibold text-white">Add to Playlist</h2>
            {trackTitle && (
              <p className="text-xs text-[var(--text-secondary)] mt-0.5 line-clamp-1">
                {trackTitle}
              </p>
            )}
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-400 hover:text-white hover:bg-[var(--bg-hover)] transition-colors"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleCreate} className="flex gap-2 mb-4">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="New playlist name..."
            className="flex-1 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] px-3 py-2 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[var(--accent)]"
          />
          <button
            type="submit"
            disabled={!newName.trim() || creating}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-3.5 py-2 text-sm font-semibold text-[var(--accent-contrast)] hover:bg-[var(--accent-hover)] disabled:opacity-40 transition-colors shrink-0"
          >
            <Plus className="h-4 w-4" />
            Create
          </button>
        </form>

        <div className="max-h-60 overflow-y-auto space-y-1.5">
          {customPlaylists.length === 0 ? (
            <p className="text-sm text-[var(--text-secondary)] text-center py-6">
              No playlists yet. Create one above to organize this song.
            </p>
          ) : (
            customPlaylists.map((pl) => {
              const alreadyIn = pl.trackIds.includes(trackId);
              return (
                <button
                  key={pl.id}
                  onClick={async () => {
                    await addTrackToPlaylist(pl.id, trackId);
                    onClose();
                  }}
                  className="w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-[var(--bg-hover)] transition-colors border border-transparent hover:border-[var(--border-subtle)]"
                >
                  <div className="h-9 w-9 rounded-lg bg-[var(--bg-elevated)] flex items-center justify-center shrink-0">
                    <ListMusic className="h-4 w-4 text-[var(--accent)]" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-white truncate">{pl.name}</p>
                    <p className="text-xs text-[var(--text-secondary)]">
                      {pl.trackIds.length} {pl.trackIds.length === 1 ? "song" : "songs"}
                      {pl.source === "spotify" ? " • Spotify" : ""}
                    </p>
                  </div>
                  {alreadyIn && (
                    <span className="text-[11px] font-medium text-[var(--accent)]">Added</span>
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
