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
} from "lucide-react";
import { useSonora } from "@/components/SonoraProvider";
import { Artwork } from "@/components/Artwork";
import { formatDuration, getGreeting } from "@/lib/format";

export default function DashboardPage() {
  const {
    isReady,
    tracks,
    playlists,
    downloads,
    settings,
    spotifySession,
    isSpotifyConnected,
    connectSpotify,
    toggleFavorite,
    loadSampleLibrary,
  } = useSonora();

  const favoriteTracks = tracks.filter((t) => t.isFavorite);
  const importedPlaylists = playlists.filter((p) => p.source === "spotify");
  const recentTracks = tracks.slice(0, 6);
  const completedDownloads = downloads.filter((d) => d.status === "completed");

  const displayName =
    settings.displayName.trim() || spotifySession?.user?.display_name || "";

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
              Your personal music hub for Spotify discovery, custom collections, and
              authorized audio files.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Link
              href="/search"
              className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-[var(--accent-contrast)] hover:bg-[var(--accent-hover)] transition-colors"
            >
              <Search className="h-4 w-4" />
              Search Music
            </Link>
            {!isSpotifyConnected && (
              <button
                onClick={() => connectSpotify().catch(() => {})}
                className="inline-flex items-center gap-2 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-strong)] px-4 py-2.5 text-sm font-medium text-white hover:bg-[var(--bg-hover)] transition-colors"
              >
                Connect Spotify
              </button>
            )}
          </div>
        </div>
      </section>

      {/* KPI Stats */}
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
          href="/library?tab=favorites"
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

        <Link
          href="/playlists"
          className="group rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] p-5 hover:border-[var(--border-strong)] transition-all"
        >
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-medium text-[var(--text-secondary)]">
              Spotify Playlists
            </span>
            <ListMusic className="h-4 w-4 text-sky-400" />
          </div>
          <p className="text-2xl sm:text-3xl font-bold text-white tabular-nums">
            {importedPlaylists.length}
          </p>
          <p className="text-xs text-[var(--text-muted)] mt-1 group-hover:text-[var(--text-secondary)] transition-colors">
            {playlists.length} total playlists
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
            Authorized audio files
          </p>
        </Link>
      </section>

      {/* Main Content Grid */}
      {tracks.length === 0 && playlists.length === 0 ? (
        <section className="rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] p-8 sm:p-12 text-center">
          <div className="h-12 w-12 rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center mx-auto mb-4">
            <Sparkles className="h-6 w-6" />
          </div>
          <h2 className="text-lg font-semibold text-white">Start building your library</h2>
          <p className="text-sm text-[var(--text-secondary)] max-w-md mx-auto mt-1.5 mb-6">
            Connect Spotify to import playlists and search tracks, upload audio files you
            own, or load a small sample catalog to explore SONORA right away.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              onClick={loadSampleLibrary}
              className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-[var(--accent-contrast)] hover:bg-[var(--accent-hover)] transition-colors"
            >
              <Sparkles className="h-4 w-4" />
              Load Sample Library
            </button>
            <Link
              href="/downloads"
              className="inline-flex items-center gap-2 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-strong)] px-4 py-2.5 text-sm font-medium text-white hover:bg-[var(--bg-hover)] transition-colors"
            >
              <Upload className="h-4 w-4" />
              Upload Audio Files
            </Link>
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
            <div className="divide-y divide-[var(--border-subtle)]">
              {recentTracks.map((track) => (
                <div
                  key={track.id}
                  className="flex items-center gap-3 py-3 first:pt-0 last:pb-0 group"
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
                  {track.spotifyUrl && (
                    <a
                      href={track.spotifyUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-1.5 rounded-lg text-zinc-500 hover:text-[var(--accent)] hover:bg-[var(--bg-hover)] transition-colors"
                      aria-label="Open on Spotify"
                    >
                      <ExternalLink className="h-4 w-4" />
                    </a>
                  )}
                </div>
              ))}
            </div>
          </section>

          {/* Right Column: Favorite Songs & Imported Playlists */}
          <div className="space-y-6">
            <section className="rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] p-5">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-semibold text-white">Favorite Songs</h2>
                <Link
                  href="/library?tab=favorites"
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
                <h2 className="text-base font-semibold text-white">Playlists</h2>
                <Link
                  href="/playlists"
                  className="text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--accent)] transition-colors"
                >
                  Manage
                </Link>
              </div>
              {playlists.length === 0 ? (
                <p className="text-xs text-[var(--text-secondary)] py-4 text-center">
                  No playlists yet. Import from Spotify or create your own.
                </p>
              ) : (
                <div className="space-y-3">
                  {playlists.slice(0, 4).map((pl) => (
                    <Link
                      key={pl.id}
                      href="/playlists"
                      className="flex items-center gap-3 rounded-xl p-1.5 -mx-1.5 hover:bg-[var(--bg-hover)] transition-colors"
                    >
                      <Artwork src={pl.coverUrl} alt={pl.name} size="sm" />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-white truncate">{pl.name}</p>
                        <p className="text-xs text-[var(--text-secondary)]">
                          {pl.trackIds.length}{" "}
                          {pl.trackIds.length === 1 ? "song" : "songs"} •{" "}
                          {pl.source === "spotify" ? "Spotify" : "Custom"}
                        </p>
                      </div>
                    </Link>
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
