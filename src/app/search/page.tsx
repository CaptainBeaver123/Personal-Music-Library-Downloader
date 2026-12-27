"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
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
  Download,
  Link2,
  ChevronLeft,
  ChevronRight,
  Info,
} from "lucide-react";
import { useSonora } from "@/components/SonoraProvider";
import { Artwork } from "@/components/Artwork";
import { AddToPlaylistModal } from "@/components/AddToPlaylistModal";
import { formatDuration, parseSpotifyReferenceUrl } from "@/lib/format";
import type {
  DiscoveryTrack,
  ParsedSpotifyLink,
  ProviderFilter,
  ProviderStatus,
  SearchFilter,
  UnifiedSearchResponse,
} from "@/types/music";

const FILTER_OPTIONS: Array<{ value: SearchFilter; label: string }> = [
  { value: "all", label: "Keywords" },
  { value: "track", label: "Song Title" },
  { value: "artist", label: "Artist" },
  { value: "album", label: "Album" },
];

const SOURCE_OPTIONS: Array<{ value: ProviderFilter; label: string }> = [
  { value: "all", label: "All Sources" },
  { value: "jamendo", label: "Jamendo" },
  { value: "archive", label: "Internet Archive" },
  { value: "youtube", label: "YouTube" },
  { value: "metadata", label: "Metadata Only" },
];

const PROVIDER_BADGE: Record<DiscoveryTrack["provider"], string> = {
  jamendo: "bg-emerald-500/15 text-emerald-300 border-emerald-500/25",
  archive: "bg-sky-500/15 text-sky-300 border-sky-500/25",
  youtube: "bg-rose-500/15 text-rose-300 border-rose-500/25",
  musicbrainz: "bg-zinc-500/15 text-zinc-300 border-zinc-500/25",
};

function SearchContent() {
  const searchParams = useSearchParams();
  const initialQ = searchParams.get("q") ?? "";

  const {
    tracks,
    saveDiscoveryTrack,
    toggleFavorite,
    startAuthorizedDownload,
    toast,
  } = useSonora();

  const [query, setQuery] = useState(initialQ);
  const [filter, setFilter] = useState<SearchFilter>("all");
  const [source, setSource] = useState<ProviderFilter>("all");
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);

  const [results, setResults] = useState<DiscoveryTrack[]>([]);
  const [providerStatuses, setProviderStatuses] = useState<ProviderStatus[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [playlistTarget, setPlaylistTarget] = useState<{ id: string; title: string } | null>(
    null
  );

  // Optional local-only Spotify link identification
  const [showRefTool, setShowRefTool] = useState(false);
  const [refUrl, setRefUrl] = useState("");
  const [parsedRef, setParsedRef] = useState<ParsedSpotifyLink | null>(null);
  const [refTitle, setRefTitle] = useState("");
  const [refArtist, setRefArtist] = useState("");
  const [refError, setRefError] = useState<string | null>(null);

  const runSearch = useCallback(
    async (q: string, f: SearchFilter, s: ProviderFilter, p: number) => {
      const trimmed = q.trim();
      if (!trimmed) return;

      setLoading(true);
      setError(null);
      setSearched(true);

      try {
        const params = new URLSearchParams({
          q: trimmed,
          filter: f,
          source: s,
          page: String(p),
        });
        const response = await fetch(`/api/search?${params.toString()}`);
        if (!response.ok) {
          const data = (await response.json().catch(() => ({}))) as { error?: string };
          throw new Error(data.error || `Search failed (HTTP ${response.status}).`);
        }
        const data = (await response.json()) as UnifiedSearchResponse;
        setResults(data.results ?? []);
        setProviderStatuses(data.providers ?? []);
        setHasMore(Boolean(data.hasMore));
        setPage(p);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to search music catalogs.");
        setResults([]);
        setProviderStatuses([]);
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    const trimmed = initialQ.trim();
    if (!trimmed) return;
    let active = true;

    (async () => {
      try {
        const params = new URLSearchParams({
          q: trimmed,
          filter: "all",
          source: "all",
          page: "1",
        });
        const response = await fetch(`/api/search?${params.toString()}`);
        if (!response.ok) return;
        const data = (await response.json()) as UnifiedSearchResponse;
        if (!active) return;
        setResults(data.results ?? []);
        setProviderStatuses(data.providers ?? []);
        setHasMore(Boolean(data.hasMore));
        setPage(1);
        setSearched(true);
      } catch {
        // leave empty on initial background error
      }
    })();

    return () => {
      active = false;
    };
  }, [initialQ]);

  function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    runSearch(query, filter, source, 1);
  }

  function handleSourceChange(nextSource: ProviderFilter) {
    setSource(nextSource);
    if (query.trim() && searched) {
      runSearch(query, filter, nextSource, 1);
    }
  }

  function handleParseRefUrl(e: React.FormEvent) {
    e.preventDefault();
    const parsed = parseSpotifyReferenceUrl(refUrl);
    if (!parsed) {
      setParsedRef(null);
      setRefError("Could not recognize a Spotify URL or URI. Paste a valid track/playlist/album link.");
      return;
    }
    setRefError(null);
    setParsedRef(parsed);
  }

  function handleSearchFromRef(e: React.FormEvent) {
    e.preventDefault();
    const combined = [refTitle.trim(), refArtist.trim()].filter(Boolean).join(" ");
    if (!combined) return;
    setQuery(combined);
    setFilter("all");
    setShowRefTool(false);
    runSearch(combined, "all", source, 1);
  }

  function findInLibrary(id: string) {
    return tracks.find((t) => t.id === id);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Search Music
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Independent discovery across MusicBrainz, Cover Art Archive, Jamendo, and
            Internet Archive.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowRefTool((v) => !v)}
          className="self-start sm:self-auto inline-flex items-center gap-1.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] px-3.5 py-2 text-xs font-medium text-zinc-200 hover:border-[var(--border-strong)] hover:text-white transition-colors"
        >
          <Link2 className="h-3.5 w-3.5 text-[var(--accent)]" />
          Identify Link
        </button>
      </div>

      {/* Optional Local-Only Spotify Reference Link Identifier */}
      {showRefTool && (
        <div className="rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-strong)] p-5 space-y-4">
          <div className="space-y-1">
            <h2 className="text-sm font-semibold text-white">
              Optional Link Reference Identifier (Offline Parser)
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Paste a Spotify link to extract its identifier locally without connecting to
              Spotify APIs. Supply the title and artist to search independent catalogs.
            </p>
          </div>
          <form onSubmit={handleParseRefUrl} className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={refUrl}
              onChange={(e) => setRefUrl(e.target.value)}
              placeholder="https://open.spotify.com/track/... or spotify:track:..."
              className="flex-1 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] px-3.5 py-2 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-[var(--accent)]"
            />
            <button
              type="submit"
              className="rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-strong)] px-4 py-2 text-xs font-medium text-white hover:bg-[var(--bg-hover)] shrink-0"
            >
              Parse Locally
            </button>
          </form>

          {refError && (
            <p className="text-xs text-rose-400">{refError}</p>
          )}

          {parsedRef && (
            <form onSubmit={handleSearchFromRef} className="space-y-3 pt-2 border-t border-[var(--border-subtle)]">
              <div className="flex items-start gap-2 rounded-xl bg-[var(--bg-primary)]/70 border border-[var(--border-subtle)] p-3 text-xs">
                <Info className="h-4 w-4 text-[var(--accent)] shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <p className="text-white font-medium">
                    Detected {parsedRef.type} ID:{" "}
                    <code className="text-[var(--accent)]">{parsedRef.id}</code>
                  </p>
                  <p className="text-[var(--text-secondary)]">
                    SONORA does not contact Spotify. Enter the song title and artist below to
                    search independent catalogs.
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={refTitle}
                  onChange={(e) => setRefTitle(e.target.value)}
                  placeholder="Song or playlist title"
                  required
                  className="rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] px-3.5 py-2 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-[var(--accent)]"
                />
                <input
                  type="text"
                  value={refArtist}
                  onChange={(e) => setRefArtist(e.target.value)}
                  placeholder="Artist name (optional)"
                  className="rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] px-3.5 py-2 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-[var(--accent)]"
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-contrast)] hover:bg-[var(--accent-hover)]"
                >
                  Search Independent Catalogs
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* Search Form & Filters */}
      <div className="rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] p-4 sm:p-5 space-y-3.5">
        <form onSubmit={handleFormSubmit} className="flex flex-col sm:flex-row gap-3">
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
            disabled={loading || !query.trim()}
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

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-[var(--text-muted)] mr-1">Field:</span>
            {FILTER_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setFilter(opt.value)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                  filter === opt.value
                    ? "bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--accent)]/30"
                    : "bg-[var(--bg-primary)] text-[var(--text-secondary)] border border-[var(--border-subtle)] hover:text-white"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-[var(--text-muted)] mr-1">Source:</span>
            {SOURCE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => handleSourceChange(opt.value)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                  source === opt.value
                    ? "bg-[var(--bg-elevated)] text-white border border-[var(--border-strong)]"
                    : "bg-[var(--bg-primary)] text-[var(--text-secondary)] border border-[var(--border-subtle)] hover:text-white"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Provider Status Notices */}
      {providerStatuses.some((p) => p.message) && (
        <div className="space-y-1.5">
          {providerStatuses
            .filter((p) => p.message)
            .map((p) => (
              <div
                key={p.provider}
                className="rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] px-4 py-2 text-xs text-[var(--text-secondary)] flex items-center gap-2"
              >
                <Info className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                <span>
                  <strong className="text-zinc-200">{p.label}:</strong> {p.message}
                </span>
              </div>
            ))}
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
            <div key={i} className="h-14 rounded-xl bg-[var(--bg-elevated)]" />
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
                  <th className="py-3 pl-5 pr-3">Track</th>
                  <th className="py-3 px-3 hidden md:table-cell">Album</th>
                  <th className="py-3 px-3 hidden lg:table-cell">Source & License</th>
                  <th className="py-3 px-3 text-right hidden sm:table-cell">Duration</th>
                  <th className="py-3 pl-3 pr-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {results.map((item) => {
                  const saved = findInLibrary(item.id);
                  return (
                    <tr
                      key={item.id}
                      className="hover:bg-[var(--bg-hover)]/60 transition-colors"
                    >
                      <td className="py-3 pl-5 pr-3">
                        <div className="flex items-center gap-3 min-w-[200px]">
                          <Artwork src={item.albumArt} alt={item.album} size="sm" />
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-white truncate max-w-[260px]">
                              {item.title}
                            </p>
                            <p className="text-xs text-[var(--text-secondary)] truncate max-w-[260px]">
                              {item.artist}
                              {item.releaseYear ? ` • ${item.releaseYear}` : ""}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3 text-xs text-[var(--text-secondary)] hidden md:table-cell max-w-[180px] truncate">
                        {item.album}
                      </td>
                      <td className="py-3 px-3 hidden lg:table-cell">
                        <div className="flex flex-col items-start gap-1">
                          <span
                            className={`inline-block rounded-md border px-2 py-0.5 text-[10px] font-semibold ${PROVIDER_BADGE[item.provider]}`}
                          >
                            {item.providerLabel}
                          </span>
                          <span
                            className="text-[11px] text-[var(--text-muted)]"
                            title={item.audioNote}
                          >
                            {item.license}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-3 text-xs text-[var(--text-muted)] text-right tabular-nums hidden sm:table-cell">
                        {formatDuration(item.durationMs)}
                      </td>
                      <td className="py-3 pl-3 pr-5">
                        <div className="flex items-center justify-end gap-1">
                          {item.downloadable && item.downloadUrl && (
                            <button
                              onClick={() =>
                                startAuthorizedDownload({
                                  url: item.downloadUrl!,
                                  fileName: `${item.artist} - ${item.title}.${(
                                    item.downloadFormat || "MP3"
                                  ).toLowerCase()}`,
                                  title: item.title,
                                  artist: item.artist,
                                  format: item.downloadFormat || "MP3",
                                  sourceType:
                                    item.provider === "jamendo" ? "jamendo" : "archive",
                                  sourceLabel: item.providerLabel,
                                  license: item.license,
                                })
                              }
                              title={`Authorized ${item.downloadFormat || "MP3"} download`}
                              className="inline-flex items-center gap-1 rounded-lg bg-[var(--accent)] px-2.5 py-1.5 text-xs font-semibold text-[var(--accent-contrast)] hover:bg-[var(--accent-hover)] transition-colors"
                            >
                              <Download className="h-3.5 w-3.5" />
                              <span className="hidden xl:inline">Download</span>
                            </button>
                          )}

                          <button
                            onClick={async () => {
                              await saveDiscoveryTrack(item);
                              toast(`Saved "${item.title}" to your library.`, "success");
                            }}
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
                          </button>

                          <button
                            onClick={async () => {
                              if (saved) {
                                await toggleFavorite(saved.id);
                              } else {
                                await saveDiscoveryTrack(item, { favorite: true });
                                toast(`Added "${item.title}" to favorites.`, "success");
                              }
                            }}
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
                            onClick={async () => {
                              const s = await saveDiscoveryTrack(item);
                              setPlaylistTarget({
                                id: s.id,
                                title: `${s.title} — ${s.artist}`,
                              });
                            }}
                            title="Add to Playlist"
                            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-[var(--bg-elevated)] transition-colors"
                            aria-label="Add to playlist"
                          >
                            <ListPlus className="h-4 w-4" />
                          </button>

                          {item.externalUrl && (
                            <a
                              href={item.externalUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              title={
                                item.provider === "youtube"
                                  ? "Open on YouTube"
                                  : `View on ${item.providerLabel}`
                              }
                              className="inline-flex items-center gap-1 p-1.5 rounded-lg text-zinc-400 hover:text-[var(--accent)] hover:bg-[var(--bg-elevated)] transition-colors"
                              aria-label={
                                item.provider === "youtube"
                                  ? "Open on YouTube"
                                  : "Open source page"
                              }
                            >
                              <ExternalLink className="h-4 w-4" />
                              {item.provider === "youtube" && (
                                <span className="text-[11px] font-medium hidden xl:inline">
                                  Open on YouTube
                                </span>
                              )}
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

          {/* Pagination */}
          <div className="px-5 py-3 border-t border-[var(--border-subtle)] flex items-center justify-between text-xs">
            <span className="text-[var(--text-secondary)]">Page {page}</span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => runSearch(query, filter, source, page - 1)}
                disabled={page <= 1 || loading}
                className="inline-flex items-center gap-1 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] px-3 py-1.5 text-white hover:bg-[var(--bg-hover)] disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Prev
              </button>
              <button
                onClick={() => runSearch(query, filter, source, page + 1)}
                disabled={!hasMore || loading}
                className="inline-flex items-center gap-1 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] px-3 py-1.5 text-white hover:bg-[var(--bg-hover)] disabled:opacity-40"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Empty Search State */}
      {!loading && searched && !error && results.length === 0 && (
        <div className="rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] p-10 text-center">
          <Disc3 className="h-8 w-8 text-zinc-500 mx-auto mb-3" />
          <p className="text-sm font-medium text-white">No matching tracks found</p>
          <p className="text-xs text-[var(--text-secondary)] mt-1">
            Try broader keywords or switch the source filter to All Sources.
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

export default function SearchPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-7 w-7 text-[var(--accent)] animate-spin" />
        </div>
      }
    >
      <SearchContent />
    </Suspense>
  );
}
