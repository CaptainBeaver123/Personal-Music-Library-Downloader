"use client";

import { useRef, useState } from "react";
import {
  Palette,
  Database,
  Trash2,
  Download,
  Upload,
  Compass,
  Info,
  HardDrive,
} from "lucide-react";
import { useSonora } from "@/components/SonoraProvider";
import { exportFullLibraryBackup } from "@/lib/export";
import { formatBytes } from "@/lib/format";
import type { AccentOption, AudioFormat, ThemeMode, TrackSortOption } from "@/types/music";

const ACCENTS: Array<{ id: AccentOption; label: string; swatch: string }> = [
  { id: "green", label: "Emerald Green", swatch: "#1DB954" },
  { id: "coral", label: "Coral Red", swatch: "#FA2D48" },
  { id: "blue", label: "Ocean Blue", swatch: "#3B82F6" },
  { id: "amber", label: "Warm Amber", swatch: "#F59E0B" },
];

const AUDIO_FORMATS: AudioFormat[] = ["MP3", "WAV", "FLAC", "M4A", "OGG"];

export default function SettingsPage() {
  const {
    tracks,
    playlists,
    folders,
    downloads,
    settings,
    updateSettings,
    clearLibraryCache,
    restoreBackup,
    toast,
  } = useSonora();

  const [confirmClear, setConfirmClear] = useState(false);
  const backupInputRef = useRef<HTMLInputElement | null>(null);

  const totalStorageBytes = downloads
    .filter((d) => d.status === "completed")
    .reduce((sum, d) => sum + (d.sizeBytes || 0), 0);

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
          Configure independent music sources, download defaults, appearance, and local
          IndexedDB storage.
        </p>
      </div>

      {/* Music Source Preferences */}
      <section className="rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Compass className="h-4 w-4 text-[var(--accent)]" />
          <h2 className="text-base font-semibold text-white">Music Source Preferences</h2>
        </div>
        <p className="text-xs text-[var(--text-secondary)]">
          Choose which independent catalogs SONORA queries during discovery. Jamendo requires
          a server-side <code className="text-zinc-200">JAMENDO_CLIENT_ID</code> environment
          variable on Vercel.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {(
            [
              {
                key: "musicbrainz" as const,
                label: "MusicBrainz",
                desc: "Metadata & Cover Art Archive",
              },
              {
                key: "jamendo" as const,
                label: "Jamendo",
                desc: "Indie & CC authorized audio",
              },
              {
                key: "archive" as const,
                label: "Internet Archive",
                desc: "Public audio collections",
              },
            ] as const
          ).map((src) => {
            const enabled = settings.enabledSources[src.key];
            return (
              <button
                key={src.key}
                type="button"
                onClick={() =>
                  updateSettings({
                    enabledSources: {
                      ...settings.enabledSources,
                      [src.key]: !enabled,
                    },
                  })
                }
                className={`rounded-xl p-3.5 text-left border transition-all ${
                  enabled
                    ? "bg-[var(--accent-soft)] border-[var(--accent)]/40"
                    : "bg-[var(--bg-primary)] border-[var(--border-subtle)] opacity-70"
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="text-xs font-semibold text-white">{src.label}</span>
                  <span
                    className={`h-2 w-2 rounded-full ${
                      enabled ? "bg-[var(--accent)]" : "bg-zinc-600"
                    }`}
                  />
                </div>
                <p className="text-[11px] text-[var(--text-secondary)]">{src.desc}</p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Download Preferences */}
      <section className="rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2">
          <HardDrive className="h-4 w-4 text-[var(--accent)]" />
          <h2 className="text-base font-semibold text-white">Download Preferences</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="default-format" className="text-xs font-medium text-zinc-200">
              Default Audio Format
            </label>
            <select
              id="default-format"
              value={settings.defaultAudioFormat}
              onChange={(e) =>
                updateSettings({ defaultAudioFormat: e.target.value as AudioFormat })
              }
              className="w-full rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] px-3.5 py-2 text-xs text-white focus:outline-none focus:border-[var(--accent)]"
            >
              {AUDIO_FORMATS.map((fmt) => (
                <option key={fmt} value={fmt}>
                  {fmt}
                </option>
              ))}
            </select>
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
              <option value="album">Album (A–Z)</option>
            </select>
          </div>
        </div>
      </section>

      {/* Theme Settings */}
      <section className="rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] p-5 sm:p-6 space-y-5">
        <div className="flex items-center gap-2">
          <Palette className="h-4 w-4 text-[var(--accent)]" />
          <h2 className="text-base font-semibold text-white">Theme Settings</h2>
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

        <div className="space-y-1.5 max-w-sm">
          <label htmlFor="display-name" className="text-xs font-medium text-zinc-200">
            Dashboard Greeting Name (optional)
          </label>
          <input
            id="display-name"
            type="text"
            value={settings.displayName}
            onChange={(e) => updateSettings({ displayName: e.target.value })}
            placeholder="Your name"
            className="w-full rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] px-3.5 py-2 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-[var(--accent)]"
          />
        </div>
      </section>

      {/* Library Management & Storage Information */}
      <section className="rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Database className="h-4 w-4 text-[var(--accent)]" />
          <h2 className="text-base font-semibold text-white">
            Library Management & Storage
          </h2>
        </div>

        <p className="text-xs text-[var(--text-secondary)]">
          Stored locally in IndexedDB:{" "}
          <strong className="text-white">{tracks.length}</strong> songs,{" "}
          <strong className="text-white">{playlists.length}</strong> playlists,{" "}
          <strong className="text-white">{folders.length}</strong> collections, and{" "}
          <strong className="text-white">{downloads.length}</strong> file records (
          <strong className="text-white">{formatBytes(totalStorageBytes)}</strong>).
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

      {/* Application Info */}
      <section className="rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] p-5 flex items-start gap-3 text-xs text-[var(--text-secondary)]">
        <Info className="h-4 w-4 text-[var(--accent)] shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="font-semibold text-white">SONORA — Independent Music Library v2.0</p>
          <p>
            No account, database, or proprietary streaming service integration is required.
            All library data stays in your browser via IndexedDB.
          </p>
        </div>
      </section>
    </div>
  );
}
