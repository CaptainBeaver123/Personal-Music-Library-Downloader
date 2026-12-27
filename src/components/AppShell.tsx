"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Search,
  ListMusic,
  Library,
  Download,
  Settings,
  Menu,
  X,
  Play,
  Pause,
  AudioLines,
  AlertTriangle,
} from "lucide-react";
import { useSonora } from "@/components/SonoraProvider";
import { formatDuration } from "@/lib/format";

const NAV_ITEMS = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/search", label: "Search Music", icon: Search },
  { href: "/playlists", label: "Spotify Playlists", icon: ListMusic },
  { href: "/library", label: "My Library", icon: Library },
  { href: "/downloads", label: "Downloads", icon: Download },
  { href: "/settings", label: "Settings", icon: Settings },
];

function SonoraLogo() {
  return (
    <Link href="/" className="flex items-center gap-2.5 group">
      <div className="h-9 w-9 rounded-xl bg-[var(--accent)] flex items-center justify-center shadow-lg shadow-black/30 transition-transform group-hover:scale-105">
        <AudioLines className="h-5 w-5 text-[var(--accent-contrast)]" strokeWidth={2.4} />
      </div>
      <div className="leading-tight">
        <span className="block text-base font-extrabold tracking-tight text-white">
          SONORA
        </span>
        <span className="block text-[10px] font-medium text-[var(--text-secondary)] tracking-wide">
          Music Library
        </span>
      </div>
    </Link>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const {
    spotifySession,
    isSpotifyConnected,
    isSpotifyExpired,
    player,
    togglePlayPause,
    seekTo,
    closePlayer,
  } = useSonora();

  const isCallbackRoute = pathname === "/callback";

  if (isCallbackRoute) {
    return <main className="min-h-screen bg-[var(--bg-primary)]">{children}</main>;
  }

  return (
    <div className="min-h-screen bg-[var(--bg-primary)] text-[var(--text-primary)] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-[var(--bg-secondary)] border-r border-[var(--border-subtle)] px-4 py-6 z-30">
        <div className="px-2 mb-8">
          <SonoraLogo />
        </div>

        <nav className="flex-1 space-y-1" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const active =
              item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                  active
                    ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                    : "text-[var(--text-secondary)] hover:text-white hover:bg-[var(--bg-hover)]"
                }`}
              >
                <Icon className="h-[18px] w-[18px] shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Spotify Connection Status Card */}
        <div className="mt-6 pt-4 border-t border-[var(--border-subtle)]">
          <Link
            href="/settings"
            className="flex items-center gap-3 rounded-xl p-2.5 bg-[var(--bg-primary)]/60 border border-[var(--border-subtle)] hover:border-[var(--border-strong)] transition-colors"
          >
            <div
              className={`h-2.5 w-2.5 rounded-full shrink-0 ${
                isSpotifyConnected
                  ? "bg-[var(--accent)]"
                  : isSpotifyExpired
                    ? "bg-amber-400"
                    : "bg-zinc-600"
              }`}
            />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-white truncate">
                {isSpotifyConnected
                  ? spotifySession?.user?.display_name || "Spotify Connected"
                  : isSpotifyExpired
                    ? "Session Expired"
                    : "Spotify Not Connected"}
              </p>
              <p className="text-[11px] text-[var(--text-secondary)] truncate">
                {isSpotifyConnected
                  ? "Catalog & playlists active"
                  : isSpotifyExpired
                    ? "Click to reconnect"
                    : "Connect in Settings"}
              </p>
            </div>
          </Link>
        </div>
      </aside>

      {/* Mobile Header */}
      <header className="lg:hidden fixed top-0 inset-x-0 h-16 z-40 bg-[var(--bg-secondary)]/95 backdrop-blur-md border-b border-[var(--border-subtle)] flex items-center justify-between px-4">
        <SonoraLogo />
        <button
          onClick={() => setMobileOpen(true)}
          className="rounded-xl p-2 text-zinc-300 hover:text-white hover:bg-[var(--bg-hover)] transition-colors"
          aria-label="Open menu"
        >
          <Menu className="h-5 w-5" />
        </button>
      </header>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative w-72 max-w-[82vw] bg-[var(--bg-secondary)] border-r border-[var(--border-subtle)] flex flex-col p-5 z-10">
            <div className="flex items-center justify-between mb-7">
              <SonoraLogo />
              <button
                onClick={() => setMobileOpen(false)}
                className="rounded-xl p-2 text-zinc-400 hover:text-white hover:bg-[var(--bg-hover)]"
                aria-label="Close menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1">
              {NAV_ITEMS.map((item) => {
                const active =
                  item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                      active
                        ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                        : "text-[var(--text-secondary)] hover:text-white hover:bg-[var(--bg-hover)]"
                    }`}
                  >
                    <Icon className="h-[18px] w-[18px] shrink-0" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {isSpotifyExpired && (
          <div className="mt-16 lg:mt-0 bg-amber-500/10 border-b border-amber-500/20 px-4 sm:px-8 py-2.5 flex items-center justify-between gap-3 text-xs text-amber-200">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
              <span>Your Spotify session has expired. Reconnect to keep syncing playlists.</span>
            </div>
            <Link
              href="/settings"
              className="font-semibold text-amber-300 hover:text-white whitespace-nowrap"
            >
              Reconnect →
            </Link>
          </div>
        )}

        <main
          className={`flex-1 w-full max-w-6xl mx-auto px-4 sm:px-8 py-6 sm:py-8 ${
            isSpotifyExpired ? "pt-6" : "pt-22 lg:pt-8"
          } ${player.file ? "pb-28" : "pb-12"}`}
        >
          {children}
        </main>
      </div>

      {/* Persistent mini audio player for authorized local files */}
      {player.file && (
        <div className="fixed bottom-0 inset-x-0 lg:left-64 z-40 bg-[var(--bg-secondary)]/95 backdrop-blur-lg border-t border-[var(--border-strong)] px-4 sm:px-6 py-3">
          <div className="max-w-6xl mx-auto flex items-center gap-4">
            <button
              onClick={togglePlayPause}
              className="h-10 w-10 rounded-full bg-[var(--accent)] text-[var(--accent-contrast)] flex items-center justify-center shrink-0 hover:bg-[var(--accent-hover)] transition-transform active:scale-95"
              aria-label={player.isPlaying ? "Pause audio" : "Play audio"}
            >
              {player.isPlaying ? (
                <Pause className="h-4 w-4 fill-current" />
              ) : (
                <Play className="h-4 w-4 fill-current ml-0.5" />
              )}
            </button>

            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2 mb-1">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-white truncate">
                    {player.file.title}
                  </p>
                  <p className="text-xs text-[var(--text-secondary)] truncate">
                    {player.file.artist} • {player.file.format}
                  </p>
                </div>
                <span className="text-xs text-[var(--text-secondary)] tabular-nums shrink-0">
                  {formatDuration(player.currentTime * 1000)} /{" "}
                  {formatDuration(player.duration * 1000)}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={Math.max(player.duration, 1)}
                step={0.1}
                value={Math.min(player.currentTime, Math.max(player.duration, 1))}
                onChange={(e) => seekTo(Number(e.target.value))}
                className="w-full h-1 accent-[var(--accent)] bg-zinc-700 rounded-lg cursor-pointer"
                aria-label="Seek audio position"
              />
            </div>

            <button
              onClick={closePlayer}
              className="rounded-lg p-1.5 text-zinc-400 hover:text-white hover:bg-[var(--bg-hover)] transition-colors shrink-0"
              aria-label="Close player"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
