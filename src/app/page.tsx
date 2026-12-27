"use client";

import Link from "next/link";
import {
  Music2,
  Heart,
  ListMusic,
  Download,
  Search,
  ExternalLink,
  ArrowRight,
  Sparkles,
  Upload,
  Compass,
  Play,
} from "lucide-react";
import { useSonora } from "@/components/SonoraProvider";
import { Artwork } from "@/components/Artwork";
import { formatBytes, formatDuration, getGreeting } from "@/lib/format";

const DISCOVERY_TOPICS = [
  { label: "Ambient", query: "ambient" },
  { label: "Lo-Fi Beats", query: "lofi" },
  { label: "Classical Piano", query: "classical piano" },
  { label: "Synthwave", query: "synthwave" },
  { label: "Acoustic Guitar", query: "acoustic guitar" },
  { label: "Jazz Quartet", query: "jazz" },
];

export default function DashboardPage() {
  const {
    isReady,
    tracks,
    playlists,
    downloads,
    settings,
    toggleFavorite,
    playLocalFile,
    loadSampleLibrary,
  } = useSonora();

  const favoriteTracks = tracks.filter((t) => t.isFavorite);
  const recentTracks = tracks.slice(0, 6);
  const completedDownloads = downloads.filter((d) => d.status === "completed");
  const recentDownloads = downloads.slice(0, 4);
  const displayName = settings.displayName.trim();

  if (!isReady) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-36 rounded-2xl bg-[var(--bg-secondary)]" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-24 rounded-2xl bg-[var(--bg-secondary)]" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Welcome Hero */}
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#1d2520] via-[var(--bg-secondary)] to-[var(--bg-secondary)] border border-[var(--border-subtle)] p-6 sm:p-8">
        <div className="absolute -top-20 -right-16 h-56 w-56 rounded-full bg-[var(--accent)]/12 blur-3xl pointer-events-none" />
        <div className="relative flex flex-col sm:flex-row sm:items-center sm:justify-between gap-5">
          <div className="space-y-1.5">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              {getGreeting()}
              {displayName ? `, ${displayName}` : ""}
            </h1>
            <p className="text-sm sm:text-base text-[var(--text-secondary)] max-w-xl">
              Discover open-licensed music across MusicBrainz, Jamendo, and Internet Archive,
              and manage your personal library locally.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Link
              href="/search"
              className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-[var(--accent-contrast)] hover:bg-[var(--accent-hover)] transition-colors"
            >
              <Search className="h-4 w-4" />
              Discover Music
            </Link>
            <Link
              href="/downloads"
              className="inline-flex items-center gap-2 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-strong)] px-4 py-2.5 text-sm font-medium text-white hover:bg-[var(--bg-hover)] transition-colors"
            >
              <Upload className="h-4 w-4" />
              Upload Audio
            </Link>
          </div>
        </div>
      </section>

      {/* Independent KPI Stats */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Link
          href="/library"
          className="group rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] p-5 hover:border-[var(--border-strong)] transition-all"
        >
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-medium text-[var(--text-secondary)]">
              Total Songs
            </span>
            <Music2 className="h-4 w-4 text-[var(--accent)]" />
          </div>
          <p className="text-2xl sm:text-3xl font-bold text-white tabular-nums">
            {tracks.length}
          </p>
          <p className="text-xs text-[var(--text-muted)] mt-1 group-hover:text-[var(--text-secondary)] transition-colors">
            In your library
          </p>
        </Link>

        <Link
          href="/downloads"
          className="group rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] p-5 hover:border-[var(--border-strong)] transition-all"
        >
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-medium text-[var(--text-secondary)]">
              Downloaded Files
            </span>
            <Download className="h-4 w-4 text-amber-400" />
          </div>
          <p className="text-2xl sm:text-3xl font-bold text-white tabular-nums">
            {completedDownloads.length}
          </p>
          <p className="text-xs text-[var(--text-muted)] mt-1 group-hover:text-[var(--text-secondary)] transition-colors">
            Local & authorized audio
          </p>
        </Link>

        <Link
          href="/playlists"
          className="group rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] p-5 hover:border-[var(--border-strong)] transition-all"
        >
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-medium text-[var(--text-secondary)]">
              Playlists
            </span>
            <ListMusic className="h-4 w-4 text-sky-400" />
          </div>
          <p className="text-2xl sm:text-3xl font-bold text-white tabular-nums">
            {playlists.length}
          </p>
          <p className="text-xs text-[var(--text-muted)] mt-1 group-hover:text-[var(--text-secondary)] transition-colors">
            Custom collections
          </p>
        </Link>

        <Link
          href="/library"
          className="group rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] p-5 hover:border-[var(--border-strong)] transition-all"
        >
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-medium text-[var(--text-secondary)]">
              Favorites
            </span>
            <Heart className="h-4 w-4 text-rose-400" />
          </div>
          <p className="text-2xl sm:text-3xl font-bold text-white tabular-nums">
            {favoriteTracks.length}
          </p>
          <p className="text-xs text-[var(--text-muted)] mt-1 group-hover:text-[var(--text-secondary)] transition-colors">
            Starred tracks
          </p>
        </Link>
      </section>

      {/* Discovery Recommendations */}
      <section className="rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] p-5">
        <div className="flex items-center gap-2 mb-3">
          <Compass className="h-4 w-4 text-[var(--accent)]" />
          <h2 className="text-sm font-semibold text-white">Discovery Recommendations</h2>
        </div>
        <div className="flex flex-wrap gap-2">
          {DISCOVERY_TOPICS.map((topic) => (
            <Link
              key={topic.query}
              href={`/search?q=${encodeURIComponent(topic.query)}`}
              className="rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] px-3.5 py-2 text-xs font-medium text-zinc-200 hover:border-[var(--accent)]/50 hover:text-[var(--accent)] transition-colors"
            >
              {topic.label}
            </Link>
          ))}
        </div>
      </section>

      {/* Main Content Grid */}
      {tracks.length === 0 && downloads.length === 0 ? (
        <section className="rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] p-8 sm:p-12 text-center">
          <div className="h-12 w-12 rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center mx-auto mb-4">
            <Sparkles className="h-6 w-6" />
          </div>
          <h2 className="text-lg font-semibold text-white">Start building your library</h2>
          <p className="text-sm text-[var(--text-secondary)] max-w-md mx-auto mt-1.5 mb-6">
            Search open catalogs for tracks and metadata, upload audio files you own, or
            load sample entries to explore SONORA right away.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/search"
              className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-[var(--accent-contrast)] hover:bg-[var(--accent-hover)] transition-colors"
            >
              <Search className="h-4 w-4" />
              Search Music
            </Link>
            <button
              onClick={loadSampleLibrary}
              className="inline-flex items-center gap-2 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-strong)] px-4 py-2.5 text-sm font-medium text-white hover:bg-[var(--bg-hover)] transition-colors"
            >
              <Sparkles className="h-4 w-4" />
              Load Sample Library
            </button>
          </div>
        </section>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Recently Added Songs */}
          <section className="lg:col-span-2 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] p-5 sm:p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold text-white">Recently Added Songs</h2>
              <Link
                href="/library"
                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--accent)] transition-colors"
              >
                View all
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            {recentTracks.length === 0 ? (
              <p className="text-xs text-[var(--text-secondary)] py-6 text-center">
                No saved songs yet. Discover music in Search.
              </p>
            ) : (
              <div className="divide-y divide-[var(--border-subtle)]">
                {recentTracks.map((track) => (
                  <div
                    key={track.id}
                    className="flex items-center gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <Artwork src={track.albumArt} alt={track.album} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-white truncate">{track.title}</p>
                      <p className="text-xs text-[var(--text-secondary)] truncate">
                        {track.artist} • {track.album}
                      </p>
                    </div>
                    <span className="hidden sm:block text-xs text-[var(--text-muted)] tabular-nums">
                      {formatDuration(track.durationMs)}
                    </span>
                    <button
                      onClick={() => toggleFavorite(track.id)}
                      className={`p-1.5 rounded-lg transition-colors ${
                        track.isFavorite
                          ? "text-rose-400 hover:bg-rose-500/10"
                          : "text-zinc-500 hover:text-white hover:bg-[var(--bg-hover)]"
                      }`}
                      aria-label={track.isFavorite ? "Remove from favorites" : "Add to favorites"}
                    >
                      <Heart
                        className={`h-4 w-4 ${track.isFavorite ? "fill-current" : ""}`}
                      />
                    </button>
                    {track.externalUrl && (
                      <a
                        href={track.externalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-1.5 rounded-lg text-zinc-500 hover:text-[var(--accent)] hover:bg-[var(--bg-hover)] transition-colors"
                        aria-label="Open source page"
                      >
                        <ExternalLink className="h-4 w-4" />
                      </a>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Right Column: Favorite Tracks & Recent Downloads */}
          <div className="space-y-6">
            <section className="rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] p-5">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-semibold text-white">Favorite Tracks</h2>
                <Link
                  href="/library"
                  className="text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--accent)] transition-colors"
                >
                  See all
                </Link>
              </div>
              {favoriteTracks.length === 0 ? (
                <p className="text-xs text-[var(--text-secondary)] py-4 text-center">
                  Tap the heart on any song to pin it here.
                </p>
              ) : (
                <div className="space-y-3">
                  {favoriteTracks.slice(0, 4).map((track) => (
                    <div key={track.id} className="flex items-center gap-3">
                      <Artwork src={track.albumArt} alt={track.album} size="sm" />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-white truncate">
                          {track.title}
                        </p>
                        <p className="text-xs text-[var(--text-secondary)] truncate">
                          {track.artist}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] p-5">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-semibold text-white">Recent Downloads</h2>
                <Link
                  href="/downloads"
                  className="text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--accent)] transition-colors"
                >
                  Manage
                </Link>
              </div>
              {recentDownloads.length === 0 ? (
                <p className="text-xs text-[var(--text-secondary)] py-4 text-center">
                  No local or downloaded files yet.
                </p>
              ) : (
                <div className="space-y-3">
                  {recentDownloads.map((file) => (
                    <div key={file.id} className="flex items-center gap-3">
                      <button
                        onClick={() => file.blob && playLocalFile(file)}
                        disabled={!file.blob}
                        className="h-9 w-9 rounded-lg bg-[var(--bg-elevated)] text-[var(--accent)] flex items-center justify-center shrink-0 hover:bg-[var(--bg-hover)] disabled:opacity-40"
                        aria-label={`Play ${file.title}`}
                      >
                        <Play className="h-3.5 w-3.5 fill-current ml-0.5" />
                      </button>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-white truncate">
                          {file.fileName}
                        </p>
                        <p className="text-xs text-[var(--text-secondary)]">
                          {file.format} • {formatBytes(file.sizeBytes)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
