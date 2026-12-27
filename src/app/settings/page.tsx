"use client";

import { useRef, useState } from "react";
import {
  CheckCircle2,
  XCircle,
  Copy,
  Check,
  Palette,
  Database,
  Trash2,
  Download,
  Upload,
  LogOut,
  ExternalLink,
  AlertTriangle,
} from "lucide-react";
import { useSonora } from "@/components/SonoraProvider";
import {
  getSpotifyClientId,
  getSpotifyRedirectUri,
  hasEnvSpotifyClientId,
  saveCustomSpotifyClientId,
} from "@/lib/spotify";
import { exportFullLibraryBackup } from "@/lib/export";
import type { AccentOption, ThemeMode, TrackSortOption } from "@/types/music";

const ACCENTS: Array<{ id: AccentOption; label: string; swatch: string }> = [
  { id: "green", label: "Spotify Green", swatch: "#1DB954" },
  { id: "coral", label: "Apple Coral", swatch: "#FA2D48" },
  { id: "blue", label: "Ocean Blue", swatch: "#3B82F6" },
  { id: "amber", label: "Warm Amber", swatch: "#F59E0B" },
];

export default function SettingsPage() {
  const {
    tracks,
    playlists,
    folders,
    downloads,
    settings,
    spotifySession,
    isSpotifyConnected,
    isSpotifyExpired,
    updateSettings,
    connectSpotify,
    disconnectSpotify,
    clearLibraryCache,
    restoreBackup,
    toast,
  } = useSonora();

  const [clientIdInput, setClientIdInput] = useState(() =>
    typeof window !== "undefined" ? getSpotifyClientId() : ""
  );
  const [redirectUri] = useState(() =>
    typeof window !== "undefined" ? getSpotifyRedirectUri() : ""
  );
  const [copiedUri, setCopiedUri] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const backupInputRef = useRef<HTMLInputElement | null>(null);

  const envConfigured = hasEnvSpotifyClientId();

  function handleSaveClientId(e: React.FormEvent) {
    e.preventDefault();
    saveCustomSpotifyClientId(clientIdInput);
    toast("Spotify Client ID saved locally.", "success");
  }

  async function handleCopyRedirectUri() {
    try {
      await navigator.clipboard.writeText(redirectUri);
      setCopiedUri(true);
      toast("Redirect URI copied to clipboard.", "success");
      setTimeout(() => setCopiedUri(false), 2000);
    } catch {
      toast("Could not copy automatically. Please select and copy the URL.", "info");
    }
  }

  async function handleImportBackup(fileList: FileList | null) {
    const file = fileList?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      await restoreBackup(parsed);
    } catch {
      toast("Invalid backup JSON file.", "error");
    }
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="space-y-1">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
          Settings
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Manage your Spotify OAuth connection, appearance, and local IndexedDB library.
        </p>
      </div>

      {/* Spotify Connection Card */}
      <section className="rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            {isSpotifyConnected ? (
              <CheckCircle2 className="h-5 w-5 text-[var(--accent)] shrink-0 mt-0.5" />
            ) : isSpotifyExpired ? (
              <AlertTriangle className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" />
            ) : (
              <XCircle className="h-5 w-5 text-zinc-500 shrink-0 mt-0.5" />
            )}
            <div>
              <h2 className="text-base font-semibold text-white">Spotify Connection</h2>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                {isSpotifyConnected
                  ? `Connected as ${
                      spotifySession?.user?.display_name || spotifySession?.user?.id || "Spotify User"
                    }${spotifySession?.user?.email ? ` (${spotifySession.user.email})` : ""}`
                  : isSpotifyExpired
                    ? "Your session has expired. Reconnect to resume Spotify API access."
                    : "Not connected. Uses official Spotify OAuth Authorization Code with PKCE."}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isSpotifyConnected ? (
              <button
                onClick={disconnectSpotify}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-500/15 border border-rose-500/30 px-4 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/25 transition-colors"
              >
                <LogOut className="h-3.5 w-3.5" />
                Disconnect Spotify
              </button>
            ) : (
              <button
                onClick={() => connectSpotify().catch(() => {})}
                className="rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-contrast)] hover:bg-[var(--accent-hover)] transition-colors"
              >
                {isSpotifyExpired ? "Reconnect Spotify" : "Connect Spotify"}
              </button>
            )}
          </div>
        </div>

        {/* Client ID & Redirect URI Setup */}
        <div className="pt-4 border-t border-[var(--border-subtle)] space-y-4">
          <form onSubmit={handleSaveClientId} className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="spotify-client-id"
                className="text-xs font-medium text-zinc-200"
              >
                Spotify Client ID{" "}
                {envConfigured && (
                  <span className="text-[11px] text-[var(--accent)] font-normal ml-1">
                    (Loaded from environment)
                  </span>
                )}
              </label>
              <a
                href="https://developer.spotify.com/dashboard"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[11px] text-[var(--accent)] hover:underline"
              >
                Developer Dashboard
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                id="spotify-client-id"
                type="text"
                value={clientIdInput}
                onChange={(e) => setClientIdInput(e.target.value)}
                placeholder="Paste your public Spotify Client ID"
                className="flex-1 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] px-3.5 py-2 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-[var(--accent)] font-mono"
              />
              <button
                type="submit"
                className="rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-strong)] px-4 py-2 text-xs font-medium text-white hover:bg-[var(--bg-hover)] transition-colors shrink-0"
              >
                Save Client ID
              </button>
            </div>
            <p className="text-[11px] text-[var(--text-muted)]">
              Never enter your Spotify Client Secret here. PKCE works securely in the browser
              using only your public Client ID.
            </p>
          </form>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-zinc-200">
              Redirect URI (add this to your Spotify App settings)
            </label>
            <div className="flex items-center gap-2">
              <code className="flex-1 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] px-3.5 py-2 text-xs text-zinc-300 truncate">
                {redirectUri || "—"}
              </code>
              <button
                type="button"
                onClick={handleCopyRedirectUri}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] px-3 py-2 text-xs font-medium text-white hover:bg-[var(--bg-hover)] shrink-0"
              >
                {copiedUri ? (
                  <Check className="h-3.5 w-3.5 text-[var(--accent)]" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                {copiedUri ? "Copied" : "Copy"}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Theme Preferences */}
      <section className="rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] p-5 sm:p-6 space-y-5">
        <div className="flex items-center gap-2">
          <Palette className="h-4 w-4 text-[var(--accent)]" />
          <h2 className="text-base font-semibold text-white">Theme Preferences</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div className="space-y-2">
            <label className="text-xs font-medium text-zinc-200">Surface Theme</label>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { id: "dark", label: "Graphite Dark", swatch: "#101114" },
                  { id: "midnight", label: "Midnight OLED", swatch: "#090A0D" },
                ] as Array<{ id: ThemeMode; label: string; swatch: string }>
              ).map((option) => (
                <button
                  key={option.id}
                  onClick={() => updateSettings({ theme: option.id })}
                  className={`flex items-center gap-2.5 rounded-xl p-3 text-left text-xs font-medium border transition-all ${
                    settings.theme === option.id
                      ? "bg-[var(--bg-elevated)] border-[var(--accent)]/60 text-white"
                      : "bg-[var(--bg-primary)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-white"
                  }`}
                >
                  <span
                    className="h-4 w-4 rounded-full border border-white/20 shrink-0"
                    style={{ backgroundColor: option.swatch }}
                  />
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-medium text-zinc-200">Accent Color</label>
            <div className="grid grid-cols-2 gap-2">
              {ACCENTS.map((accent) => (
                <button
                  key={accent.id}
                  onClick={() => updateSettings({ accent: accent.id })}
                  className={`flex items-center gap-2.5 rounded-xl p-2.5 text-left text-xs font-medium border transition-all ${
                    settings.accent === accent.id
                      ? "bg-[var(--bg-elevated)] border-[var(--accent)]/60 text-white"
                      : "bg-[var(--bg-primary)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-white"
                  }`}
                >
                  <span
                    className="h-3.5 w-3.5 rounded-full shrink-0"
                    style={{ backgroundColor: accent.swatch }}
                  />
                  {accent.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
          <div className="space-y-1.5">
            <label htmlFor="display-name" className="text-xs font-medium text-zinc-200">
              Greeting Name (optional)
            </label>
            <input
              id="display-name"
              type="text"
              value={settings.displayName}
              onChange={(e) => updateSettings({ displayName: e.target.value })}
              placeholder="Overrides Spotify display name"
              className="w-full rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] px-3.5 py-2 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-[var(--accent)]"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="default-sort" className="text-xs font-medium text-zinc-200">
              Default Library Sort
            </label>
            <select
              id="default-sort"
              value={settings.defaultSort}
              onChange={(e) =>
                updateSettings({ defaultSort: e.target.value as TrackSortOption })
              }
              className="w-full rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] px-3.5 py-2 text-xs text-white focus:outline-none focus:border-[var(--accent)]"
            >
              <option value="dateAdded">Date Added</option>
              <option value="title">Title (A–Z)</option>
              <option value="artist">Artist (A–Z)</option>
            </select>
          </div>
        </div>
      </section>

      {/* Library Management & Cache */}
      <section className="rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Database className="h-4 w-4 text-[var(--accent)]" />
          <h2 className="text-base font-semibold text-white">Library Management</h2>
        </div>

        <p className="text-xs text-[var(--text-secondary)]">
          Stored locally in your browser via IndexedDB: <strong className="text-white">{tracks.length}</strong>{" "}
          songs, <strong className="text-white">{playlists.length}</strong> playlists,{" "}
          <strong className="text-white">{folders.length}</strong> collections, and{" "}
          <strong className="text-white">{downloads.length}</strong> local file records.
        </p>

        <div className="flex flex-wrap gap-2.5">
          <button
            onClick={() => {
              exportFullLibraryBackup(tracks, playlists, folders);
              toast("Downloaded full library backup JSON.", "success");
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] px-4 py-2 text-xs font-medium text-white hover:bg-[var(--bg-hover)] transition-colors"
          >
            <Download className="h-3.5 w-3.5 text-[var(--accent)]" />
            Export Library Backup
          </button>

          <button
            onClick={() => backupInputRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] px-4 py-2 text-xs font-medium text-white hover:bg-[var(--bg-hover)] transition-colors"
          >
            <Upload className="h-3.5 w-3.5 text-sky-400" />
            Restore Backup JSON
          </button>
          <input
            ref={backupInputRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => {
              handleImportBackup(e.target.files);
              e.target.value = "";
            }}
          />

          {!confirmClear ? (
            <button
              onClick={() => setConfirmClear(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-rose-500/10 border border-rose-500/25 px-4 py-2 text-xs font-medium text-rose-300 hover:bg-rose-500/20 transition-colors sm:ml-auto"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear Local Cache
            </button>
          ) : (
            <div className="inline-flex items-center gap-2 sm:ml-auto">
              <span className="text-xs text-rose-300">Erase all local data?</span>
              <button
                onClick={async () => {
                  await clearLibraryCache();
                  setConfirmClear(false);
                }}
                className="rounded-xl bg-rose-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-600"
              >
                Confirm
              </button>
              <button
                onClick={() => setConfirmClear(false)}
                className="rounded-xl px-2.5 py-1.5 text-xs text-zinc-400 hover:text-white"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
