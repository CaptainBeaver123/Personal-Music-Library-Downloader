"use client";

import { useRef, useState } from "react";
import {
  Upload,
  Link2,
  Download,
  Trash2,
  Play,
  Pause,
  Loader2,
  ShieldCheck,
  HardDrive,
  FileAudio,
  AlertCircle,
  CheckCircle2,
  XCircle,
  RefreshCw,
  FileSpreadsheet,
} from "lucide-react";
import { useSonora } from "@/components/SonoraProvider";
import {
  createId,
  detectAudioFormat,
  formatBytes,
  formatDate,
  formatDuration,
  mimeForFormat,
  parseArtistTitleFromFileName,
} from "@/lib/format";
import { downloadLocalBlob } from "@/lib/export";
import { exportDownloadHistoryToCsv } from "@/lib/playlist-import";
import type { LocalAudioFile } from "@/types/music";

function readAudioDuration(blob: Blob): Promise<number | undefined> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(blob);
    const audio = document.createElement("audio");
    audio.preload = "metadata";
    const cleanup = () => {
      URL.revokeObjectURL(url);
      audio.src = "";
    };
    audio.onloadedmetadata = () => {
      const ms = Number.isFinite(audio.duration) ? Math.round(audio.duration * 1000) : undefined;
      cleanup();
      resolve(ms);
    };
    audio.onerror = () => {
      cleanup();
      resolve(undefined);
    };
    audio.src = url;
  });
}

const FORMAT_BADGE_STYLES: Record<string, string> = {
  FLAC: "bg-emerald-500/15 text-emerald-300 border-emerald-500/25",
  WAV: "bg-sky-500/15 text-sky-300 border-sky-500/25",
  MP3: "bg-amber-500/15 text-amber-300 border-amber-500/25",
  M4A: "bg-rose-500/15 text-rose-300 border-rose-500/25",
  OGG: "bg-teal-500/15 text-teal-300 border-teal-500/25",
};

export default function DownloadsPage() {
  const {
    downloads,
    saveDownloadRecord,
    startAuthorizedDownload,
    cancelDownload,
    deleteDownloadRecord,
    playLocalFile,
    player,
    toast,
  } = useSonora();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [directUrl, setDirectUrl] = useState("");
  const [importingUrl, setImportingUrl] = useState(false);
  const [urlError, setUrlError] = useState<string | null>(null);

  const totalBytes = downloads
    .filter((d) => d.status === "completed")
    .reduce((sum, d) => sum + (d.sizeBytes || 0), 0);

  async function processLocalFiles(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;

    let addedCount = 0;
    for (const file of Array.from(fileList)) {
      const format = detectAudioFormat(file.name, file.type);
      if (!format) {
        toast(
          `Unsupported format: "${file.name}". Supported: MP3, WAV, FLAC, M4A, OGG.`,
          "error"
        );
        continue;
      }

      const id = createId("file");
      const { title, artist } = parseArtistTitleFromFileName(file.name);
      const durationMs = await readAudioDuration(file);

      const record: LocalAudioFile = {
        id,
        fileName: file.name,
        title,
        artist,
        format,
        sizeBytes: file.size,
        mimeType: file.type || mimeForFormat(format),
        status: "completed",
        sourceType: "upload",
        sourceLabel: "Local Upload",
        durationMs,
        dateAdded: Date.now(),
        blob: file,
      };

      await saveDownloadRecord(record);
      addedCount += 1;
    }

    if (addedCount > 0) {
      toast(
        `Added ${addedCount} ${addedCount === 1 ? "file" : "files"} to your local library.`,
        "success"
      );
    }
  }

  async function handleImportFromUrl(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = directUrl.trim();
    if (!trimmed) return;

    setImportingUrl(true);
    setUrlError(null);
    const result = await startAuthorizedDownload({
      url: trimmed,
      sourceType: "url",
      sourceLabel: "Direct Authorized URL",
    });
    setImportingUrl(false);

    if (result?.status === "completed") {
      setDirectUrl("");
    } else if (result?.status === "failed") {
      setUrlError(result.errorMessage || "Failed to import audio file.");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Downloads
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Manage audio files you own or are authorized to download (MP3, WAV, FLAC, M4A,
            OGG).
          </p>
        </div>
        <div className="inline-flex items-center gap-2 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] px-3.5 py-2 text-xs text-[var(--text-secondary)]">
          <HardDrive className="h-4 w-4 text-[var(--accent)]" />
          <span>
            {downloads.filter((d) => d.status === "completed").length} files •{" "}
            <strong className="text-white">{formatBytes(totalBytes)}</strong> stored locally
          </span>
        </div>
      </div>

      {/* Compliance note */}
      <div className="rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] px-4 py-3 flex items-start gap-2.5 text-xs text-[var(--text-secondary)]">
        <ShieldCheck className="h-4 w-4 text-[var(--accent)] shrink-0 mt-0.5" />
        <p>
          SONORA only supports uploading locally owned audio files and downloading from
          explicitly authorized sources. Metadata-only results and protected streaming
          platforms cannot be downloaded.
        </p>
      </div>

      {/* Upload & URL Import Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            processLocalFiles(e.dataTransfer.files);
          }}
          onClick={() => fileInputRef.current?.click()}
          className={`rounded-2xl border-2 border-dashed p-6 sm:p-8 flex flex-col items-center justify-center text-center cursor-pointer transition-all ${
            dragging
              ? "border-[var(--accent)] bg-[var(--accent-soft)]"
              : "border-[var(--border-strong)] bg-[var(--bg-secondary)] hover:border-[var(--accent)]/60"
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".mp3,.wav,.flac,.m4a,.ogg,.oga,audio/mpeg,audio/wav,audio/flac,audio/mp4,audio/ogg"
            className="hidden"
            onChange={(e) => {
              processLocalFiles(e.target.files);
              e.target.value = "";
            }}
          />
          <div className="h-11 w-11 rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center mb-3">
            <Upload className="h-5 w-5" />
          </div>
          <p className="text-sm font-semibold text-white">Upload local audio files</p>
          <p className="text-xs text-[var(--text-secondary)] mt-1">
            Drag & drop or click to browse • MP3, WAV, FLAC, M4A, OGG
          </p>
        </div>

        <div className="rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <Link2 className="h-4 w-4 text-[var(--accent)]" />
              <h2 className="text-sm font-semibold text-white">
                Import from authorized direct URL
              </h2>
            </div>
            <p className="text-xs text-[var(--text-secondary)] mb-4">
              Paste a direct link to a royalty-free, open-licensed, or personal audio file
              (max 50 MB).
            </p>
          </div>

          <form onSubmit={handleImportFromUrl} className="space-y-2.5">
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="url"
                value={directUrl}
                onChange={(e) => setDirectUrl(e.target.value)}
                placeholder="https://example.com/audio/my-track.ogg"
                required
                className="flex-1 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[var(--accent)]"
              />
              <button
                type="submit"
                disabled={importingUrl || !directUrl.trim()}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-[var(--accent-contrast)] hover:bg-[var(--accent-hover)] disabled:opacity-40 transition-colors shrink-0"
              >
                {importingUrl ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Download className="h-4 w-4" />
                )}
                Import
              </button>
            </div>
            {urlError && (
              <p className="text-xs text-rose-400 flex items-start gap-1.5">
                <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                <span>{urlError}</span>
              </p>
            )}
          </form>
        </div>
      </div>

      {/* Download History / Local Files Table */}
      <section className="rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] overflow-hidden">
        <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between">
          <h2 className="text-sm font-semibold text-white">
            Download History & Local Files ({downloads.length})
          </h2>
        </div>

        {downloads.length === 0 ? (
          <div className="p-10 text-center">
            <FileAudio className="h-8 w-8 text-zinc-500 mx-auto mb-3" />
            <p className="text-sm font-medium text-white">No local audio files yet</p>
            <p className="text-xs text-[var(--text-secondary)] mt-1">
              Upload your owned MP3, WAV, FLAC, M4A, or OGG files or download an authorized
              track from Search.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  <th className="py-3 pl-5 pr-3">File Name & Source</th>
                  <th className="py-3 px-3">Format</th>
                  <th className="py-3 px-3 hidden sm:table-cell">Size</th>
                  <th className="py-3 px-3 hidden md:table-cell">Duration</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 pl-3 pr-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {downloads.map((file) => {
                  const isCurrent = player.file?.id === file.id;
                  const badgeClass =
                    FORMAT_BADGE_STYLES[file.format] ??
                    "bg-zinc-500/15 text-zinc-300 border-zinc-500/25";
                  return (
                    <tr
                      key={file.id}
                      className="hover:bg-[var(--bg-hover)]/50 transition-colors"
                    >
                      <td className="py-3 pl-5 pr-3">
                        <div className="min-w-[160px] max-w-[300px]">
                          <p className="text-sm font-medium text-white truncate">
                            {file.fileName}
                          </p>
                          <p className="text-[11px] text-[var(--text-secondary)] truncate">
                            {file.sourceLabel || file.sourceType} •{" "}
                            {formatDate(file.dateAdded)}
                          </p>
                          {file.status === "downloading" && (
                            <div className="mt-1.5 h-1.5 w-full rounded-full bg-zinc-800 overflow-hidden">
                              <div
                                className="h-full bg-[var(--accent)] transition-all"
                                style={{ width: `${file.progress ?? 15}%` }}
                              />
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className={`inline-block rounded-md border px-2 py-0.5 text-[11px] font-semibold ${badgeClass}`}
                        >
                          {file.format}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-xs text-[var(--text-secondary)] tabular-nums hidden sm:table-cell">
                        {file.sizeBytes > 0 ? formatBytes(file.sizeBytes) : "—"}
                      </td>
                      <td className="py-3 px-3 text-xs text-[var(--text-muted)] tabular-nums hidden md:table-cell">
                        {formatDuration(file.durationMs)}
                      </td>
                      <td className="py-3 px-3">
                        {file.status === "completed" && (
                          <span className="inline-flex items-center gap-1 text-xs text-[var(--accent)]">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Ready
                          </span>
                        )}
                        {file.status === "downloading" && (
                          <span className="inline-flex items-center gap-1 text-xs text-sky-400">
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            {file.progress ?? 0}%
                          </span>
                        )}
                        {file.status === "cancelled" && (
                          <span className="inline-flex items-center gap-1 text-xs text-zinc-400">
                            <XCircle className="h-3.5 w-3.5" />
                            Cancelled
                          </span>
                        )}
                        {file.status === "failed" && (
                          <span
                            className="inline-flex items-center gap-1 text-xs text-rose-400"
                            title={file.errorMessage}
                          >
                            <AlertCircle className="h-3.5 w-3.5" />
                            Failed
                          </span>
                        )}
                      </td>
                      <td className="py-3 pl-3 pr-5">
                        <div className="flex items-center justify-end gap-1">
                          {file.status === "downloading" && (
                            <button
                              onClick={() => cancelDownload(file.id)}
                              className="rounded-lg px-2 py-1 text-xs font-medium text-rose-300 hover:bg-rose-500/15"
                              title="Cancel download"
                            >
                              Cancel
                            </button>
                          )}
                          {(file.status === "failed" || file.status === "cancelled") &&
                            file.sourceUrl && (
                              <button
                                onClick={() =>
                                  startAuthorizedDownload({
                                    url: file.sourceUrl!,
                                    fileName: file.fileName,
                                    title: file.title,
                                    artist: file.artist,
                                    format: file.format,
                                    sourceType:
                                      file.sourceType === "jamendo" ||
                                      file.sourceType === "archive"
                                        ? file.sourceType
                                        : "url",
                                    sourceLabel: file.sourceLabel,
                                    license: file.license,
                                  })
                                }
                                className="p-1.5 rounded-lg text-amber-400 hover:bg-amber-500/15 transition-colors"
                                title="Retry download"
                                aria-label="Retry download"
                              >
                                <RefreshCw className="h-4 w-4" />
                              </button>
                            )}
                          {file.status === "completed" && file.blob && (
                            <>
                              <button
                                onClick={() => playLocalFile(file)}
                                className={`p-1.5 rounded-lg transition-colors ${
                                  isCurrent && player.isPlaying
                                    ? "bg-[var(--accent)] text-[var(--accent-contrast)]"
                                    : "text-zinc-300 hover:text-white hover:bg-[var(--bg-elevated)]"
                                }`}
                                title={isCurrent && player.isPlaying ? "Pause" : "Play preview"}
                                aria-label="Play audio"
                              >
                                {isCurrent && player.isPlaying ? (
                                  <Pause className="h-4 w-4" />
                                ) : (
                                  <Play className="h-4 w-4" />
                                )}
                              </button>
                              <button
                                onClick={() => {
                                  downloadLocalBlob(file);
                                  toast(`Downloading "${file.fileName}".`, "success");
                                }}
                                className="p-1.5 rounded-lg text-zinc-300 hover:text-[var(--accent)] hover:bg-[var(--bg-elevated)] transition-colors"
                                title="Download file"
                                aria-label="Download file"
                              >
                                <Download className="h-4 w-4" />
                              </button>
                            </>
                          )}
                          <button
                            onClick={async () => {
                              await deleteDownloadRecord(file.id);
                              toast(`Removed "${file.fileName}".`, "info");
                            }}
                            className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                            title="Delete file"
                            aria-label="Delete file"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
