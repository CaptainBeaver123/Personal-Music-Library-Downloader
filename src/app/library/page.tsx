"use client";

import { useMemo, useState } from "react";
import {
  Heart,
  FolderPlus,
  Plus,
  Search,
  Trash2,
  ExternalLink,
  StickyNote,
  ListPlus,
  X,
  Music2,
  Folder as FolderIcon,
  Check,
  Pencil,
} from "lucide-react";
import { useSonora } from "@/components/SonoraProvider";
import { Artwork } from "@/components/Artwork";
import { AddToPlaylistModal } from "@/components/AddToPlaylistModal";
import { createId, formatDate, formatDuration } from "@/lib/format";
import type { Track, TrackSortOption } from "@/types/music";

const FOLDER_COLORS = ["#1DB954", "#3B82F6", "#FA2D48", "#F59E0B", "#14B8A6"];

export default function LibraryPage() {
  const {
    tracks,
    folders,
    settings,
    addTrack,
    updateTrack,
    toggleFavorite,
    updateTrackNotes,
    toggleTrackFolder,
    removeTrack,
    createFolder,
    deleteFolder,
    loadSampleLibrary,
    toast,
  } = useSonora();

  const [tab, setTab] = useState<"all" | "favorites" | string>("all");
  const [sortBy, setSortBy] = useState<TrackSortOption>(settings.defaultSort || "dateAdded");
  const [searchQuery, setSearchQuery] = useState("");
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState("");
  const [folderMenuTrackId, setFolderMenuTrackId] = useState<string | null>(null);
  const [playlistTarget, setPlaylistTarget] = useState<{ id: string; title: string } | null>(
    null
  );

  // Edit metadata & album artwork modal state
  const [editingTrack, setEditingTrack] = useState<Track | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editArtist, setEditArtist] = useState("");
  const [editAlbum, setEditAlbum] = useState("");
  const [editYear, setEditYear] = useState("");
  const [editArt, setEditArt] = useState("");

  const [showAddTrack, setShowAddTrack] = useState(false);
  const [manualTitle, setManualTitle] = useState("");
  const [manualArtist, setManualArtist] = useState("");
  const [manualAlbum, setManualAlbum] = useState("");

  const [showAddFolder, setShowAddFolder] = useState(false);
  const [folderName, setFolderName] = useState("");
  const [folderColor, setFolderColor] = useState(FOLDER_COLORS[0]);

  const filteredTracks = useMemo(() => {
    let list = [...tracks];
    if (tab === "favorites") {
      list = list.filter((t) => t.isFavorite);
    } else if (tab !== "all") {
      list = list.filter((t) => t.folderIds.includes(tab));
    }

    const q = searchQuery.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (t) =>
          t.title.toLowerCase().includes(q) ||
          t.artist.toLowerCase().includes(q) ||
          t.album.toLowerCase().includes(q) ||
          t.notes.toLowerCase().includes(q)
      );
    }

    list.sort((a, b) => {
      if (sortBy === "title") return a.title.localeCompare(b.title);
      if (sortBy === "artist") return a.artist.localeCompare(b.artist);
      if (sortBy === "album") return a.album.localeCompare(b.album);
      return b.dateAdded - a.dateAdded;
    });
    return list;
  }, [tracks, tab, searchQuery, sortBy]);

  function openEditMetadata(track: Track) {
    setEditingTrack(track);
    setEditTitle(track.title);
    setEditArtist(track.artist);
    setEditAlbum(track.album);
    setEditYear(track.releaseYear || "");
    setEditArt(track.albumArt || "");
  }

  async function saveEditMetadata(e: React.FormEvent) {
    e.preventDefault();
    if (!editingTrack || !editTitle.trim() || !editArtist.trim()) return;
    await updateTrack(editingTrack.id, {
      title: editTitle.trim(),
      artist: editArtist.trim(),
      album: editAlbum.trim() || "Single",
      releaseYear: editYear.trim() || undefined,
      albumArt: editArt.trim() || undefined,
    });
    setEditingTrack(null);
    toast("Track metadata updated.", "success");
  }

  async function handleAddManualTrack(e: React.FormEvent) {
    e.preventDefault();
    if (!manualTitle.trim() || !manualArtist.trim()) return;
    const track: Track = {
      id: createId("track"),
      title: manualTitle.trim(),
      artist: manualArtist.trim(),
      album: manualAlbum.trim() || "Single",
      durationMs: 0,
      isFavorite: tab === "favorites",
      notes: "",
      folderIds: tab !== "all" && tab !== "favorites" ? [tab] : [],
      dateAdded: Date.now(),
      source: "manual",
      license: "Local Entry",
    };
    await addTrack(track);
    setManualTitle("");
    setManualArtist("");
    setManualAlbum("");
    setShowAddTrack(false);
    toast(`Added "${track.title}" to your library.`, "success");
  }

  async function handleCreateFolder(e: React.FormEvent) {
    e.preventDefault();
    if (!folderName.trim()) return;
    const created = await createFolder(folderName, folderColor);
    setFolderName("");
    setShowAddFolder(false);
    setTab(created.id);
    toast(`Created collection "${created.name}".`, "success");
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
            My Library
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Organize favorites, custom collections, editable metadata, artwork, and notes in
            local IndexedDB.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setShowAddFolder((v) => !v)}
            className="inline-flex items-center gap-2 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-strong)] px-3.5 py-2 text-sm font-medium text-white hover:bg-[var(--bg-hover)] transition-colors"
          >
            <FolderPlus className="h-4 w-4" />
            New Collection
          </button>
          <button
            onClick={() => setShowAddTrack((v) => !v)}
            className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--accent-contrast)] hover:bg-[var(--accent-hover)] transition-colors"
          >
            <Plus className="h-4 w-4" />
            Add Song
          </button>
        </div>
      </div>

      {/* Add Folder Form */}
      {showAddFolder && (
        <form
          onSubmit={handleCreateFolder}
          className="rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-strong)] p-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
        >
          <input
            type="text"
            value={folderName}
            onChange={(e) => setFolderName(e.target.value)}
            placeholder="Collection / folder name (e.g., Workout, Vinyl Wish List)"
            required
            className="flex-1 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] px-3.5 py-2 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[var(--accent)]"
          />
          <div className="flex items-center gap-1.5">
            {FOLDER_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setFolderColor(c)}
                style={{ backgroundColor: c }}
                className={`h-6 w-6 rounded-full transition-transform ${
                  folderColor === c ? "ring-2 ring-white scale-110" : "opacity-60 hover:opacity-100"
                }`}
                aria-label={`Select color ${c}`}
              />
            ))}
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              className="rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-contrast)]"
            >
              Create
            </button>
            <button
              type="button"
              onClick={() => setShowAddFolder(false)}
              className="rounded-xl px-2 py-2 text-zinc-400 hover:text-white"
              aria-label="Cancel"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </form>
      )}

      {/* Add Manual Song Form */}
      {showAddTrack && (
        <form
          onSubmit={handleAddManualTrack}
          className="rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-strong)] p-5 space-y-3"
        >
          <h2 className="text-sm font-semibold text-white">Add Song Manually</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              value={manualTitle}
              onChange={(e) => setManualTitle(e.target.value)}
              placeholder="Song title *"
              required
              className="rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] px-3.5 py-2 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[var(--accent)]"
            />
            <input
              type="text"
              value={manualArtist}
              onChange={(e) => setManualArtist(e.target.value)}
              placeholder="Artist *"
              required
              className="rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] px-3.5 py-2 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[var(--accent)]"
            />
            <input
              type="text"
              value={manualAlbum}
              onChange={(e) => setManualAlbum(e.target.value)}
              placeholder="Album (optional)"
              className="rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] px-3.5 py-2 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[var(--accent)]"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddTrack(false)}
              className="px-3 py-1.5 text-xs text-[var(--text-secondary)] hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-contrast)]"
            >
              Save Song
            </button>
          </div>
        </form>
      )}

      {/* Filter Tabs + Search + Sort */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <button
            onClick={() => setTab("all")}
            className={`rounded-xl px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition-colors ${
              tab === "all"
                ? "bg-[var(--accent)] text-[var(--accent-contrast)]"
                : "bg-[var(--bg-secondary)] text-[var(--text-secondary)] border border-[var(--border-subtle)] hover:text-white"
            }`}
          >
            All Songs ({tracks.length})
          </button>
          <button
            onClick={() => setTab("favorites")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition-colors ${
              tab === "favorites"
                ? "bg-rose-500/20 text-rose-300 border border-rose-500/30"
                : "bg-[var(--bg-secondary)] text-[var(--text-secondary)] border border-[var(--border-subtle)] hover:text-white"
            }`}
          >
            <Heart className="h-3.5 w-3.5" />
            Favorites ({tracks.filter((t) => t.isFavorite).length})
          </button>
          {folders.map((folder) => {
            const count = tracks.filter((t) => t.folderIds.includes(folder.id)).length;
            const active = tab === folder.id;
            return (
              <div key={folder.id} className="inline-flex items-center shrink-0">
                <button
                  onClick={() => setTab(folder.id)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition-colors ${
                    active
                      ? "bg-[var(--bg-elevated)] text-white border border-[var(--border-strong)]"
                      : "bg-[var(--bg-secondary)] text-[var(--text-secondary)] border border-[var(--border-subtle)] hover:text-white"
                  }`}
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: folder.color }}
                  />
                  {folder.name} ({count})
                </button>
                {active && (
                  <button
                    onClick={async () => {
                      await deleteFolder(folder.id);
                      setTab("all");
                      toast(`Deleted collection "${folder.name}".`, "info");
                    }}
                    className="ml-1 p-1.5 rounded-lg text-zinc-500 hover:text-rose-400"
                    title="Delete collection"
                    aria-label={`Delete ${folder.name}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="relative flex-1 md:w-52">
            <Search className="h-3.5 w-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter library..."
              className="w-full rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] pl-8 pr-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-[var(--accent)]"
            />
          </div>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as TrackSortOption)}
            className="rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] px-3 py-2 text-xs text-white focus:outline-none focus:border-[var(--accent)]"
            aria-label="Sort library"
          >
            <option value="dateAdded">Date Added</option>
            <option value="title">Title (A–Z)</option>
            <option value="artist">Artist (A–Z)</option>
            <option value="album">Album (A–Z)</option>
          </select>
        </div>
      </div>

      {/* Track List */}
      {filteredTracks.length === 0 ? (
        <div className="rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] p-10 text-center">
          <Music2 className="h-8 w-8 text-zinc-500 mx-auto mb-3" />
          <p className="text-sm font-medium text-white">No songs match this view</p>
          <p className="text-xs text-[var(--text-secondary)] mt-1 mb-4">
            Save tracks from Search Music, add one manually, or try sample entries.
          </p>
          {tracks.length === 0 && (
            <button
              onClick={loadSampleLibrary}
              className="rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-contrast)] hover:bg-[var(--accent-hover)]"
            >
              Load Sample Library
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredTracks.map((track) => {
            const isEditingNote = editingNoteId === track.id;
            const isFolderMenuOpen = folderMenuTrackId === track.id;

            return (
              <div
                key={track.id}
                className="rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] p-4 hover:border-[var(--border-strong)] transition-colors space-y-3"
              >
                <div className="flex items-center gap-3.5">
                  <Artwork src={track.albumArt} alt={track.album} size="md" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold text-white truncate">
                        {track.title}
                      </p>
                      {track.folderIds.length > 0 && (
                        <div className="hidden sm:flex items-center gap-1">
                          {track.folderIds.slice(0, 2).map((fid) => {
                            const f = folders.find((item) => item.id === fid);
                            if (!f) return null;
                            return (
                              <span
                                key={fid}
                                className="inline-flex items-center gap-1 rounded-md bg-[var(--bg-elevated)] px-2 py-0.5 text-[10px] text-zinc-300"
                              >
                                <span
                                  className="h-1.5 w-1.5 rounded-full"
                                  style={{ backgroundColor: f.color }}
                                />
                                {f.name}
                              </span>
                            );
                          })}
                        </div>
                      )}
                    </div>
                    <p className="text-xs text-[var(--text-secondary)] truncate">
                      {track.artist} • {track.album}
                      {track.releaseYear ? ` (${track.releaseYear})` : ""}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                      Added {formatDate(track.dateAdded)}
                      {track.durationMs > 0 ? ` • ${formatDuration(track.durationMs)}` : ""}
                      {track.license ? ` • ${track.license}` : ""}
                    </p>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => toggleFavorite(track.id)}
                      className={`p-2 rounded-lg transition-colors ${
                        track.isFavorite
                          ? "text-rose-400 hover:bg-rose-500/10"
                          : "text-zinc-400 hover:text-white hover:bg-[var(--bg-hover)]"
                      }`}
                      title="Toggle favorite"
                      aria-label="Toggle favorite"
                    >
                      <Heart
                        className={`h-4 w-4 ${track.isFavorite ? "fill-current" : ""}`}
                      />
                    </button>

                    <button
                      onClick={() => openEditMetadata(track)}
                      className="p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-[var(--bg-hover)] transition-colors"
                      title="Edit metadata & artwork"
                      aria-label="Edit metadata"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>

                    <button
                      onClick={() => {
                        if (isEditingNote) {
                          setEditingNoteId(null);
                        } else {
                          setEditingNoteId(track.id);
                          setNoteDraft(track.notes || "");
                        }
                      }}
                      className={`p-2 rounded-lg transition-colors ${
                        track.notes || isEditingNote
                          ? "text-amber-400 hover:bg-amber-500/10"
                          : "text-zinc-400 hover:text-white hover:bg-[var(--bg-hover)]"
                      }`}
                      title="Personal notes"
                      aria-label="Edit notes"
                    >
                      <StickyNote className="h-4 w-4" />
                    </button>

                    {folders.length > 0 && (
                      <button
                        onClick={() =>
                          setFolderMenuTrackId(isFolderMenuOpen ? null : track.id)
                        }
                        className={`p-2 rounded-lg transition-colors ${
                          isFolderMenuOpen
                            ? "text-[var(--accent)] bg-[var(--accent-soft)]"
                            : "text-zinc-400 hover:text-white hover:bg-[var(--bg-hover)]"
                        }`}
                        title="Assign collections"
                        aria-label="Assign collections"
                      >
                        <FolderIcon className="h-4 w-4" />
                      </button>
                    )}

                    <button
                      onClick={() =>
                        setPlaylistTarget({
                          id: track.id,
                          title: `${track.title} — ${track.artist}`,
                        })
                      }
                      className="p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-[var(--bg-hover)] transition-colors"
                      title="Add to playlist"
                      aria-label="Add to playlist"
                    >
                      <ListPlus className="h-4 w-4" />
                    </button>

                    {track.externalUrl && (
                      <a
                        href={track.externalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2 rounded-lg text-zinc-400 hover:text-[var(--accent)] hover:bg-[var(--bg-hover)] transition-colors hidden sm:flex"
                        title="Open source page"
                        aria-label="Open source page"
                      >
                        <ExternalLink className="h-4 w-4" />
                      </a>
                    )}

                    <button
                      onClick={async () => {
                        await removeTrack(track.id);
                        toast(`Removed "${track.title}".`, "info");
                      }}
                      className="p-2 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                      title="Remove from library"
                      aria-label="Remove song"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {!isEditingNote && track.notes && (
                  <p className="text-xs text-zinc-300 bg-[var(--bg-primary)]/60 border border-[var(--border-subtle)] rounded-xl px-3 py-2">
                    {track.notes}
                  </p>
                )}

                {isEditingNote && (
                  <div className="flex flex-col sm:flex-row gap-2 pt-1">
                    <input
                      type="text"
                      value={noteDraft}
                      onChange={(e) => setNoteDraft(e.target.value)}
                      placeholder="Add a personal note..."
                      className="flex-1 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-strong)] px-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-[var(--accent)]"
                      autoFocus
                    />
                    <div className="flex gap-2">
                      <button
                        onClick={async () => {
                          await updateTrackNotes(track.id, noteDraft);
                          setEditingNoteId(null);
                          toast("Note saved.", "success");
                        }}
                        className="rounded-xl bg-[var(--accent)] px-3.5 py-2 text-xs font-semibold text-[var(--accent-contrast)]"
                      >
                        Save
                      </button>
                      <button
                        onClick={() => setEditingNoteId(null)}
                        className="rounded-xl px-3 py-2 text-xs text-zinc-400 hover:text-white"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}

                {isFolderMenuOpen && folders.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-[var(--border-subtle)]">
                    <span className="text-[11px] text-[var(--text-muted)]">Collections:</span>
                    {folders.map((f) => {
                      const assigned = track.folderIds.includes(f.id);
                      return (
                        <button
                          key={f.id}
                          onClick={() => toggleTrackFolder(track.id, f.id)}
                          className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs transition-colors border ${
                            assigned
                              ? "bg-[var(--accent-soft)] border-[var(--accent)]/40 text-white"
                              : "bg-[var(--bg-primary)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-white"
                          }`}
                        >
                          {assigned && <Check className="h-3 w-3 text-[var(--accent)]" />}
                          <span>{f.name}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Edit Metadata & Artwork Modal */}
      {editingTrack && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
          onClick={() => setEditingTrack(null)}
        >
          <form
            onSubmit={saveEditMetadata}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-strong)] p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-white">Edit Track Metadata</h2>
              <button
                type="button"
                onClick={() => setEditingTrack(null)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-[var(--bg-hover)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs text-[var(--text-secondary)] mb-1">Title</label>
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  required
                  className="w-full rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] px-3 py-2 text-sm text-white focus:outline-none focus:border-[var(--accent)]"
                />
              </div>
              <div>
                <label className="block text-xs text-[var(--text-secondary)] mb-1">Artist</label>
                <input
                  type="text"
                  value={editArtist}
                  onChange={(e) => setEditArtist(e.target.value)}
                  required
                  className="w-full rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] px-3 py-2 text-sm text-white focus:outline-none focus:border-[var(--accent)]"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2">
                  <label className="block text-xs text-[var(--text-secondary)] mb-1">Album</label>
                  <input
                    type="text"
                    value={editAlbum}
                    onChange={(e) => setEditAlbum(e.target.value)}
                    className="w-full rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] px-3 py-2 text-sm text-white focus:outline-none focus:border-[var(--accent)]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[var(--text-secondary)] mb-1">Year</label>
                  <input
                    type="text"
                    value={editYear}
                    onChange={(e) => setEditYear(e.target.value)}
                    placeholder="2025"
                    className="w-full rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] px-3 py-2 text-sm text-white focus:outline-none focus:border-[var(--accent)]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs text-[var(--text-secondary)] mb-1">
                  Album Artwork URL (optional)
                </label>
                <input
                  type="url"
                  value={editArt}
                  onChange={(e) => setEditArt(e.target.value)}
                  placeholder="https://coverartarchive.org/..."
                  className="w-full rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] px-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-[var(--accent)]"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingTrack(null)}
                className="rounded-xl px-4 py-2 text-xs font-medium text-[var(--text-secondary)] hover:text-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-contrast)] hover:bg-[var(--accent-hover)]"
              >
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}

      <AddToPlaylistModal
        trackId={playlistTarget?.id ?? null}
        trackTitle={playlistTarget?.title}
        onClose={() => setPlaylistTarget(null)}
      />
    </div>
  );
}
