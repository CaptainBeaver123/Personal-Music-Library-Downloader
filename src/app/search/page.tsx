"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Search as SearchIcon,
  ExternalLink,
  Heart,
  Plus,
  Check,
  Loader2,
  AlertCircle,
  ListPlus,
  Disc3,
} from "lucide-react";
import { useSonora } from "@/components/SonoraProvider";
import { Artwork } from "@/components/Artwork";
import { AddToPlaylistModal } from "@/components/AddToPlaylistModal";
import {
  searchSpotifyTracks,
  SpotifySessionExpiredError,
} from "@/lib/spotify";
import { formatDuration } from "@/lib/format";
import type { SearchFilter, SpotifyTrackItem } from "@/types/music";

const FILTER_OPTIONS: Array<{ value: SearchFilter; label: string }> = [
  { value: "all", label: "Keywords" },
  { value: "track", label: "Song Title" },
  { value: "artist", label: "Artist" },
  { value: "album", label: "Album" },
];

export default function SearchPage() {
  const {
    tracks,
    isSpotifyConnected,
    connectSpotify,
    addSpotifyTrack,
    toggleFavorite,
    toast,
  } = useSonora();

  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<SearchFilter>("all");
  const [results, setResults] = useState<SpotifyTrackItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [playlistTarget, setPlaylistTarget] = useState<{ id: string; title: string } | null>(
    null
  );

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;

    setLoading(true);
    setError(null);
    setSearched(true);

    try {
      const items = await searchSpotifyTracks(trimmed, filter, 25);
      setResults(items);
    } catch (err) {
      if (err instanceof SpotifySessionExpiredError) {
        setError("Your Spotify session expired. Please reconnect your account to search.");
      } else {
        setError(err instanceof Error ? err.message : "Failed to search Spotify catalog.");
      }
      setResults([]);
    } finally {
      setLoading(false);
    }
  }

  function findInLibrary(spotifyId: string) {
    return tracks.find((t) => t.spotifyId === spotifyId);
  }

  async function handleSave(item: SpotifyTrackItem) {
    await addSpotifyTrack(item);
    toast(`Saved "${item.name}" to your library.`, "success");
  }

  async function handleFavorite(item: SpotifyTrackItem) {
    const existing = findInLibrary(item.id);
    if (existing) {
      await toggleFavorite(existing.id);
    } else {
      await addSpotifyTrack(item, { favorite: true });
      toast(`Added "${item.name}" to favorites.`, "success");
    }
  }

  async function handleOpenPlaylistModal(item: SpotifyTrackItem) {
    const saved = await addSpotifyTrack(item);
    setPlaylistTarget({ id: saved.id, title: `${saved.title} — ${saved.artist}` });
  }

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
          Search Music
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Discover songs, artists, and albums from the official Spotify catalog.
        </p>
      </div>

      {/* Search Form */}
      <div className="rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] p-4 sm:p-5 space-y-3">
        <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <SearchIcon className="h-4 w-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Search by ${
                FILTER_OPTIONS.find((f) => f.value === filter)?.label.toLowerCase() ?? "keyword"
              }...`}
              className="w-full rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] pl-10 pr-4 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[var(--accent)] transition-colors"
            />
          </div>
          <button
            type="submit"
            disabled={loading || !query.trim() || !isSpotifyConnected}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-5 py-2.5 text-sm font-semibold text-[var(--accent-contrast)] hover:bg-[var(--accent-hover)] disabled:opacity-40 transition-colors shrink-0"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <SearchIcon className="h-4 w-4" />
            )}
            Search
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-[var(--text-muted)] mr-1">Filter:</span>
          {FILTER_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setFilter(opt.value)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                filter === opt.value
                  ? "bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--accent)]/30"
                  : "bg-[var(--bg-primary)] text-[var(--text-secondary)] border border-[var(--border-subtle)] hover:text-white"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Not connected banner */}
      {!isSpotifyConnected && (
        <div className="rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertCircle className="h-5 w-5 text-[var(--accent)] shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm font-semibold text-white">Connect Spotify to search</h2>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                Link your Spotify account via OAuth PKCE to browse live catalog results. No
                client secret is exposed and no audio streams are downloaded.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => connectSpotify().catch(() => {})}
              className="rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-contrast)] hover:bg-[var(--accent-hover)] transition-colors"
            >
              Connect Spotify
            </button>
            <Link
              href="/settings"
              className="rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] px-3.5 py-2 text-xs font-medium text-white hover:bg-[var(--bg-hover)] transition-colors"
            >
              Configure
            </Link>
          </div>
        </div>
      )}

      {/* Error state */}
      {error && (
        <div className="rounded-xl bg-rose-500/10 border border-rose-500/20 px-4 py-3 text-sm text-rose-200 flex items-center gap-2.5">
          <AlertCircle className="h-4 w-4 text-rose-400 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Loading State */}
      {loading && (
        <div className="rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] p-6 space-y-3 animate-pulse">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-12 rounded-xl bg-[var(--bg-elevated)]" />
          ))}
        </div>
      )}

      {/* Results Table */}
      {!loading && results.length > 0 && (
        <div className="rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  <th className="py-3 pl-5 pr-3">Song</th>
                  <th className="py-3 px-3 hidden md:table-cell">Artist</th>
                  <th className="py-3 px-3 hidden lg:table-cell">Album</th>
                  <th className="py-3 px-3 text-right hidden sm:table-cell">Duration</th>
                  <th className="py-3 pl-3 pr-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {results.map((item) => {
                  const saved = findInLibrary(item.id);
                  const artists = item.artists.map((a) => a.name).join(", ");
                  return (
                    <tr
                      key={item.id}
                      className="hover:bg-[var(--bg-hover)]/60 transition-colors"
                    >
                      <td className="py-3 pl-5 pr-3">
                        <div className="flex items-center gap-3 min-w-[180px]">
                          <Artwork
                            src={item.album?.images?.[1]?.url || item.album?.images?.[0]?.url}
                            alt={item.album?.name || item.name}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-white truncate max-w-[260px]">
                              {item.name}
                            </p>
                            <p className="text-xs text-[var(--text-secondary)] truncate md:hidden">
                              {artists}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3 text-sm text-[var(--text-secondary)] hidden md:table-cell max-w-[200px] truncate">
                        {artists}
                      </td>
                      <td className="py-3 px-3 text-sm text-[var(--text-secondary)] hidden lg:table-cell max-w-[220px] truncate">
                        {item.album?.name}
                      </td>
                      <td className="py-3 px-3 text-xs text-[var(--text-muted)] text-right tabular-nums hidden sm:table-cell">
                        {formatDuration(item.duration_ms)}
                      </td>
                      <td className="py-3 pl-3 pr-5">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => handleSave(item)}
                            title={saved ? "Saved in Library" : "Save to Library"}
                            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                              saved
                                ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                                : "bg-[var(--bg-elevated)] text-zinc-200 hover:bg-[var(--bg-hover)]"
                            }`}
                          >
                            {saved ? (
                              <Check className="h-3.5 w-3.5" />
                            ) : (
                              <Plus className="h-3.5 w-3.5" />
                            )}
                            <span className="hidden xl:inline">
                              {saved ? "Saved" : "Save"}
                            </span>
                          </button>

                          <button
                            onClick={() => handleFavorite(item)}
                            title="Favorite"
                            className={`p-1.5 rounded-lg transition-colors ${
                              saved?.isFavorite
                                ? "text-rose-400 hover:bg-rose-500/10"
                                : "text-zinc-400 hover:text-white hover:bg-[var(--bg-elevated)]"
                            }`}
                            aria-label="Toggle favorite"
                          >
                            <Heart
                              className={`h-4 w-4 ${saved?.isFavorite ? "fill-current" : ""}`}
                            />
                          </button>

                          <button
                            onClick={() => handleOpenPlaylistModal(item)}
                            title="Add to Playlist"
                            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-[var(--bg-elevated)] transition-colors"
                            aria-label="Add to playlist"
                          >
                            <ListPlus className="h-4 w-4" />
                          </button>

                          {item.external_urls?.spotify && (
                            <a
                              href={item.external_urls.spotify}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Open in Spotify"
                              className="p-1.5 rounded-lg text-zinc-400 hover:text-[var(--accent)] hover:bg-[var(--bg-elevated)] transition-colors"
                              aria-label="Open in Spotify"
                            >
                              <ExternalLink className="h-4 w-4" />
                            </a>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Empty Search State */}
      {!loading && searched && !error && results.length === 0 && (
        <div className="rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] p-10 text-center">
          <Disc3 className="h-8 w-8 text-zinc-500 mx-auto mb-3" />
          <p className="text-sm font-medium text-white">No tracks found</p>
          <p className="text-xs text-[var(--text-secondary)] mt-1">
            Try a different keyword or switch the search filter above.
          </p>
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
