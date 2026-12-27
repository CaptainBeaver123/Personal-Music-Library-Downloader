"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import {
  ClipboardPaste,
  Link2,
  Upload,
  FileSpreadsheet,
  ListChecks,
  Search,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Loader2,
  Download,
  RefreshCw,
  Trash2,
  SkipForward,
  Check,
  ExternalLink,
  Info,
  Save,
} from "lucide-react";
import { useSonora } from "@/components/SonoraProvider";
import { Artwork } from "@/components/Artwork";
import { formatDuration, parseSpotifyReferenceUrl } from "@/lib/format";
import {
  computeMatchConfidence,
  parseCsvPlaylist,
  parseTextTrackList,
  type ImportedTrackItem,
  type MatchConfidence,
} from "@/lib/playlist-import";
import type {
  DiscoveryTrack,
  ParsedSpotifyLink,
  UnifiedSearchResponse,
} from "@/types/music";

type MatchStatus = "idle" | "searching" | "matched" | "not_found" | "skipped" | "error";

interface TrackMatchState {
  status: MatchStatus;
  bestMatch?: DiscoveryTrack;
  confidence?: MatchConfidence;
  decision?: "confirmed" | "rejected";
  error?: string;
}

const CONFIDENCE_STYLES: Record<MatchConfidence["level"], string> = {
  high: "bg-emerald-500/15 text-emerald-300 border-emerald-500/25",
  medium: "bg-amber-500/15 text-amber-300 border-amber-500/25",
  low: "bg-rose-500/15 text-rose-300 border-rose-500/25",
};

export default function ImportPlaylistPage() {
  const {
    createPlaylist,
    addTrackToPlaylist,
    saveDiscoveryTrack,
    addTrack,
    startAuthorizedDownload,
    downloads,
    toast,
  } = useSonora();

  // Step 1: Spotify URL Reference
  const [urlInput, setUrlInput] = useState("");
  const [urlError, setUrlError] = useState<string | null>(null);
  const [parsedLink, setParsedLink] = useState<ParsedSpotifyLink | null>(null);
  const [importingUrl, setImportingUrl] = useState(false);
  const [showFallbackNotice, setShowFallbackNotice] = useState(false);

  // Step 2: Compliant metadata import
  const [importMethod, setImportMethod] = useState<"csv" | "paste">("csv");
  const [pastedText, setPastedText] = useState("");
  const csvInputRef = useRef<HTMLInputElement | null>(null);

  // Step 3: Imported playlist review state
  const [playlistTitle, setPlaylistTitle] = useState("Imported Playlist");
  const [playlistCover, setPlaylistCover] = useState("");
  const [items, setItems] = useState<ImportedTrackItem[]>([]);

  // Step 4: Batch matching state
  const [matches, setMatches] = useState<Record<string, TrackMatchState>>({});
  const [isBatchMatching, setIsBatchMatching] = useState(false);
  const [batchProgress, setBatchProgress] = useState({ done: 0, total: 0 });
  const stopBatchRef = useRef(false);

  // Step 5: Download queue state
  const [queuedIds, setQueuedIds] = useState<string[]>([]);
  const [downloadingQueue, setDownloadingQueue] = useState(false);

  async function handlePasteFromClipboard() {
    try {
      const text = await navigator.clipboard.readText();
      setUrlInput(text.trim());
      setUrlError(null);
    } catch {
      toast("Clipboard access blocked. Paste the URL manually.", "info");
    }
  }

  function handleValidateUrl(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = urlInput.trim();
    if (!trimmed) {
      setUrlError("Please paste a Spotify playlist, track, or album URL.");
      return;
    }

    setImportingUrl(true);
    setUrlError(null);
    setShowFallbackNotice(false);

    window.setTimeout(() => {
      const parsed = parseSpotifyReferenceUrl(trimmed);
      setImportingUrl(false);

      if (!parsed || (parsed.type !== "playlist" && parsed.type !== "track" && parsed.type !== "album")) {
        setParsedLink(null);
        setUrlError(
          "Invalid link format. Use https://open.spotify.com/playlist/ID, /track/ID, or /album/ID."
        );
        return;
      }

      setParsedLink(parsed);
      setPlaylistTitle(
        parsed.type === "playlist"
          ? `Spotify Playlist (${parsed.id.slice(0, 6)})`
          : parsed.type === "album"
            ? `Spotify Album (${parsed.id.slice(0, 6)})`
            : `Spotify Track (${parsed.id.slice(0, 6)})`
      );
      setShowFallbackNotice(true);
    }, 280);
  }

  async function handleCsvUpload(fileList: FileList | null) {
    const file = fileList?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseCsvPlaylist(text);
      if (parsed.length === 0) {
        toast("No tracks found in CSV. Ensure it has Title and Artist columns.", "error");
        return;
      }
      setItems(parsed);
      setMatches({});
      setQueuedIds([]);
      if (file.name.toLowerCase().endsWith(".csv")) {
        const cleanName = file.name.replace(/\.csv$/i, "").replace(/[_-]+/g, " ").trim();
        if (cleanName) setPlaylistTitle(cleanName);
      }
      toast(`Imported ${parsed.length} tracks from CSV.`, "success");
    } catch {
      toast("Could not read CSV file.", "error");
    }
  }

  function handleParseTextList() {
    const parsed = parseTextTrackList(pastedText);
    if (parsed.length === 0) {
      toast("Paste at least one track line (e.g. Artist - Title).", "error");
      return;
    }
    setItems(parsed);
    setMatches({});
    setQueuedIds([]);
    toast(`Imported ${parsed.length} tracks from pasted list.`, "success");
  }

  function updateImportedItem(id: string, partial: Partial<ImportedTrackItem>) {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...partial } : it)));
  }

  function removeImportedItem(id: string) {
    setItems((prev) => prev.filter((it) => it.id !== id));
    setMatches((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    setQueuedIds((prev) => prev.filter((q) => q !== id));
  }

  async function matchSingleTrack(item: ImportedTrackItem): Promise<TrackMatchState> {
    setMatches((prev) => ({ ...prev, [item.id]: { status: "searching" } }));

    const query = [item.title, item.artist !== "Unknown Artist" ? item.artist : ""]
      .filter(Boolean)
      .join(" ");

    try {
      const params = new URLSearchParams({
        q: query,
        filter: "all",
        source: "all",
        page: "1",
      });
      const response = await fetch(`/api/search?${params.toString()}`);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const data = (await response.json()) as UnifiedSearchResponse;
      const candidates = data.results ?? [];

      if (candidates.length === 0) {
        const notFound: TrackMatchState = { status: "not_found" };
        setMatches((prev) => ({ ...prev, [item.id]: notFound }));
        return notFound;
      }

      // Rank candidates conservatively by title + artist similarity; prefer downloadable on ties
      const ranked = candidates
        .map((candidate) => ({
          candidate,
          confidence: computeMatchConfidence(
            item.title,
            item.artist,
            candidate.title,
            candidate.artist
          ),
        }))
        .sort((a, b) => {
          if (b.confidence.score !== a.confidence.score) {
            return b.confidence.score - a.confidence.score;
          }
          return Number(b.candidate.downloadable) - Number(a.candidate.downloadable);
        });

      const top = ranked[0];
      const state: TrackMatchState = {
        status: "matched",
        bestMatch: top.candidate,
        confidence: top.confidence,
        decision: top.confidence.level === "high" ? "confirmed" : undefined,
      };
      setMatches((prev) => ({ ...prev, [item.id]: state }));
      return state;
    } catch (err) {
      const errState: TrackMatchState = {
        status: "error",
        error: err instanceof Error ? err.message : "Search failed",
      };
      setMatches((prev) => ({ ...prev, [item.id]: errState }));
      return errState;
    }
  }

  async function handleBatchMatch() {
    if (items.length === 0) return;
    stopBatchRef.current = false;
    setIsBatchMatching(true);
    setBatchProgress({ done: 0, total: items.length });

    let completed = 0;
    for (const item of items) {
      if (stopBatchRef.current) break;
      const current = matches[item.id];
      if (current?.status === "skipped") {
        completed++;
        setBatchProgress({ done: completed, total: items.length });
        continue;
      }
      await matchSingleTrack(item);
      completed++;
      setBatchProgress({ done: completed, total: items.length });
    }

    setIsBatchMatching(false);
    toast("Batch matching finished.", "success");
  }

  function handleToggleQueue(itemId: string) {
    setQueuedIds((prev) =>
      prev.includes(itemId) ? prev.filter((id) => id !== itemId) : [...prev, itemId]
    );
  }

  async function handleDownloadQueue() {
    const eligible = queuedIds
      .map((id) => ({ id, match: matches[id]?.bestMatch }))
      .filter(
        (entry): entry is { id: string; match: DiscoveryTrack } =>
          Boolean(entry.match && entry.match.downloadable && entry.match.downloadUrl)
      );

    if (eligible.length === 0) {
      toast("Select at least one track with verified download permission.", "info");
      return;
    }

    setDownloadingQueue(true);
    for (const entry of eligible) {
      const m = entry.match;
      await startAuthorizedDownload({
        url: m.downloadUrl!,
        fileName: `${m.artist} - ${m.title}.${(m.downloadFormat || "MP3").toLowerCase()}`,
        title: m.title,
        artist: m.artist,
        format: m.downloadFormat || "MP3",
        sourceType: m.provider === "jamendo" ? "jamendo" : "archive",
        sourceLabel: m.providerLabel,
        license: m.license,
      });
    }
    setDownloadingQueue(false);
    toast(`Processed ${eligible.length} authorized downloads.`, "success");
  }

  async function handleSaveAsPlaylist() {
    if (items.length === 0) return;
    const pl = await createPlaylist(
      playlistTitle.trim() || "Imported Playlist",
      `Imported reference playlist (${items.length} tracks).`,
      parsedLink?.originalUrl
    );

    for (const item of items) {
      const match = matches[item.id];
      if (match?.bestMatch && match.decision !== "rejected") {
        const saved = await saveDiscoveryTrack(match.bestMatch);
        await addTrackToPlaylist(pl.id, saved.id);
      } else {
        const manual = await addTrack({
          id: item.id,
          title: item.title,
          artist: item.artist,
          album: item.album || "Unknown Album",
          durationMs: item.durationMs,
          isFavorite: false,
          notes: parsedLink ? `Ref: ${parsedLink.originalUrl}` : "",
          folderIds: [],
          dateAdded: Date.now(),
          source: "manual",
          license: "Imported Metadata",
        });
        await addTrackToPlaylist(pl.id, manual.id);
      }
    }

    toast(`Saved "${pl.name}" with ${items.length} tracks to Playlists.`, "success");
  }

  // Computed summary stats
  const matchedCount = items.filter((i) => matches[i.id]?.status === "matched").length;
  const downloadableCount = items.filter(
    (i) =>
      matches[i.id]?.status === "matched" &&
      matches[i.id]?.bestMatch?.downloadable &&
      matches[i.id]?.decision !== "rejected"
  ).length;
  const notFoundCount = items.filter((i) => matches[i.id]?.status === "not_found").length;
  const manualReviewCount = items.filter(
    (i) =>
      matches[i.id]?.status === "matched" &&
      matches[i.id]?.confidence?.level !== "high" &&
      !matches[i.id]?.decision
  ).length;

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
          Import Playlist
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Paste a Spotify URL as a reference, import track metadata via CSV or text list,
          and match recordings across independent catalogs.
        </p>
      </div>

      {/* Step 1: Spotify URL Reference Input */}
      <section className="rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Link2 className="h-4 w-4 text-[var(--accent)]" />
          <h2 className="text-sm font-semibold text-white">
            1. Paste Spotify Link (Reference Only)
          </h2>
        </div>

        <form onSubmit={handleValidateUrl} className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <input
              type="text"
              value={urlInput}
              onChange={(e) => {
                setUrlInput(e.target.value);
                setUrlError(null);
              }}
              placeholder="https://open.spotify.com/playlist/PLAYLIST_ID"
              className="w-full rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] px-4 py-3 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[var(--accent)]"
            />
          </div>
          <div className="flex gap-2 shrink-0">
            <button
              type="button"
              onClick={handlePasteFromClipboard}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-strong)] px-4 py-3 text-sm font-medium text-white hover:bg-[var(--bg-hover)] transition-colors"
            >
              <ClipboardPaste className="h-4 w-4" />
              Paste
            </button>
            <button
              type="submit"
              disabled={importingUrl}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-5 py-3 text-sm font-semibold text-[var(--accent-contrast)] hover:bg-[var(--accent-hover)] disabled:opacity-50 transition-colors"
            >
              {importingUrl ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Check className="h-4 w-4" />
              )}
              Import
            </button>
          </div>
        </form>

        <p className="text-[11px] text-[var(--text-muted)]">
          Supports playlist, track, and album links. SONORA never connects to Spotify APIs,
          OAuth, or protected audio streams.
        </p>

        {urlError && (
          <div className="rounded-xl bg-rose-500/10 border border-rose-500/20 px-4 py-2.5 text-xs text-rose-200 flex items-center gap-2">
            <AlertCircle className="h-4 w-4 text-rose-400 shrink-0" />
            <span>{urlError}</span>
          </div>
        )}

        {showFallbackNotice && parsedLink && (
          <div className="rounded-xl bg-amber-500/10 border border-amber-500/25 px-4 py-3 text-xs text-amber-200 flex items-start gap-2.5">
            <Info className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-semibold text-amber-100">
                Reference detected: {parsedLink.type} ID{" "}
                <code className="text-white">{parsedLink.id}</code>
              </p>
              <p>
                Playlist information could not be retrieved automatically. Import a CSV file
                or paste your track list.
              </p>
            </div>
          </div>
        )}
      </section>

      {/* Step 2: Compliant Metadata Import (CSV / Paste Track List) */}
      <section className="rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-white">2. Import Track Metadata</h2>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setImportMethod("csv")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                importMethod === "csv"
                  ? "bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--accent)]/30"
                  : "bg-[var(--bg-primary)] text-[var(--text-secondary)] border border-[var(--border-subtle)] hover:text-white"
              }`}
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              CSV File
            </button>
            <button
              type="button"
              onClick={() => setImportMethod("paste")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                importMethod === "paste"
                  ? "bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--accent)]/30"
                  : "bg-[var(--bg-primary)] text-[var(--text-secondary)] border border-[var(--border-subtle)] hover:text-white"
              }`}
            >
              <ListChecks className="h-3.5 w-3.5" />
              Paste Track List
            </button>
          </div>
        </div>

        {importMethod === "csv" ? (
          <div
            onClick={() => csvInputRef.current?.click()}
            className="rounded-xl border-2 border-dashed border-[var(--border-strong)] bg-[var(--bg-primary)]/40 hover:border-[var(--accent)]/60 p-6 text-center cursor-pointer transition-colors"
          >
            <input
              ref={csvInputRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => {
                handleCsvUpload(e.target.files);
                e.target.value = "";
              }}
            />
            <Upload className="h-6 w-6 text-[var(--accent)] mx-auto mb-2" />
            <p className="text-sm font-medium text-white">Upload playlist CSV file</p>
            <p className="text-xs text-[var(--text-secondary)] mt-1">
              Works with Exportify/Spotify CSV exports or any spreadsheet with Title and
              Artist columns.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            <textarea
              rows={6}
              value={pastedText}
              onChange={(e) => setPastedText(e.target.value)}
              placeholder={`Paste one song per line:\nArtist - Song Title\n1. Radiohead - Daydreaming\nTrack Name by Artist Name`}
              className="w-full rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] px-4 py-3 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[var(--accent)] font-mono text-xs"
            />
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleParseTextList}
                disabled={!pastedText.trim()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-contrast)] hover:bg-[var(--accent-hover)] disabled:opacity-40"
              >
                <ListChecks className="h-3.5 w-3.5" />
                Load Track List
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Step 3 & 4: Imported Playlist View & Independent Matching Engine */}
      {items.length > 0 && (
        <section className="rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] p-5 sm:p-6 space-y-5">
          {/* Header & Metadata */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0 flex-1">
              <Artwork src={playlistCover || undefined} alt={playlistTitle} size="lg" />
              <div className="min-w-0 flex-1 space-y-1.5">
                <input
                  type="text"
                  value={playlistTitle}
                  onChange={(e) => setPlaylistTitle(e.target.value)}
                  className="w-full max-w-sm bg-transparent text-lg font-bold text-white border-b border-transparent hover:border-[var(--border-strong)] focus:border-[var(--accent)] focus:outline-none"
                  aria-label="Playlist title"
                />
                <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
                  <span>{items.length} tracks imported</span>
                  <input
                    type="url"
                    value={playlistCover}
                    onChange={(e) => setPlaylistCover(e.target.value)}
                    placeholder="Optional cover image URL"
                    className="rounded-lg bg-[var(--bg-primary)] border border-[var(--border-subtle)] px-2.5 py-1 text-[11px] text-white placeholder:text-zinc-500 focus:outline-none focus:border-[var(--accent)] w-52"
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 shrink-0">
              {isBatchMatching ? (
                <button
                  onClick={() => {
                    stopBatchRef.current = true;
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-rose-500/15 border border-rose-500/30 px-4 py-2 text-xs font-semibold text-rose-300"
                >
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Stop ({batchProgress.done}/{batchProgress.total})
                </button>
              ) : (
                <button
                  onClick={handleBatchMatch}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-contrast)] hover:bg-[var(--accent-hover)]"
                >
                  <Search className="h-3.5 w-3.5" />
                  Match All Independent Sources
                </button>
              )}
              <button
                onClick={handleSaveAsPlaylist}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-strong)] px-4 py-2 text-xs font-medium text-white hover:bg-[var(--bg-hover)]"
              >
                <Save className="h-3.5 w-3.5" />
                Save Playlist
              </button>
            </div>
          </div>

          {/* Summary Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            <div className="rounded-xl bg-[var(--bg-primary)]/60 border border-[var(--border-subtle)] p-3">
              <p className="text-[11px] text-[var(--text-secondary)]">Imported</p>
              <p className="text-lg font-bold text-white tabular-nums">{items.length}</p>
            </div>
            <div className="rounded-xl bg-[var(--bg-primary)]/60 border border-[var(--border-subtle)] p-3">
              <p className="text-[11px] text-[var(--text-secondary)]">Matched</p>
              <p className="text-lg font-bold text-emerald-400 tabular-nums">{matchedCount}</p>
            </div>
            <div className="rounded-xl bg-[var(--bg-primary)]/60 border border-[var(--border-subtle)] p-3">
              <p className="text-[11px] text-[var(--text-secondary)]">Downloadable</p>
              <p className="text-lg font-bold text-[var(--accent)] tabular-nums">
                {downloadableCount}
              </p>
            </div>
            <div className="rounded-xl bg-[var(--bg-primary)]/60 border border-[var(--border-subtle)] p-3">
              <p className="text-[11px] text-[var(--text-secondary)]">Not Found</p>
              <p className="text-lg font-bold text-zinc-300 tabular-nums">{notFoundCount}</p>
            </div>
            <div className="rounded-xl bg-[var(--bg-primary)]/60 border border-[var(--border-subtle)] p-3 col-span-2 sm:col-span-1">
              <p className="text-[11px] text-[var(--text-secondary)]">Manual Review</p>
              <p className="text-lg font-bold text-amber-400 tabular-nums">
                {manualReviewCount}
              </p>
            </div>
          </div>

          {/* Track Table */}
          <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[var(--bg-primary)]/60 border-b border-[var(--border-subtle)] text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  <th className="py-2.5 pl-4 pr-2 w-8"></th>
                  <th className="py-2.5 px-3">Imported Track (Editable)</th>
                  <th className="py-2.5 px-3">Independent Match</th>
                  <th className="py-2.5 pl-2 pr-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {items.map((item) => {
                  const m = matches[item.id];
                  const canDownload = Boolean(
                    m?.bestMatch?.downloadable &&
                      m.bestMatch.downloadUrl &&
                      m.decision !== "rejected"
                  );
                  const isQueued = queuedIds.includes(item.id);

                  return (
                    <tr key={item.id} className="hover:bg-[var(--bg-hover)]/40">
                      <td className="py-3 pl-4 pr-2 align-top">
                        <input
                          type="checkbox"
                          disabled={!canDownload}
                          checked={isQueued}
                          onChange={() => handleToggleQueue(item.id)}
                          className="accent-[var(--accent)] mt-1 disabled:opacity-30"
                          aria-label={`Queue ${item.title} for authorized download`}
                        />
                      </td>
                      <td className="py-3 px-3 align-top">
                        <div className="space-y-1 min-w-[200px]">
                          <input
                            type="text"
                            value={item.title}
                            onChange={(e) =>
                              updateImportedItem(item.id, { title: e.target.value })
                            }
                            className="w-full bg-transparent text-sm font-medium text-white border-b border-transparent hover:border-[var(--border-strong)] focus:border-[var(--accent)] focus:outline-none"
                          />
                          <div className="flex flex-wrap gap-2 text-xs text-[var(--text-secondary)]">
                            <input
                              type="text"
                              value={item.artist}
                              onChange={(e) =>
                                updateImportedItem(item.id, { artist: e.target.value })
                              }
                              className="bg-transparent border-b border-transparent hover:border-[var(--border-strong)] focus:border-[var(--accent)] focus:outline-none w-36"
                            />
                            {item.album && (
                              <span className="text-[var(--text-muted)]">• {item.album}</span>
                            )}
                            {item.durationMs > 0 && (
                              <span className="text-[var(--text-muted)] tabular-nums">
                                • {formatDuration(item.durationMs)}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3 align-top min-w-[220px]">
                        {!m || m.status === "idle" ? (
                          <span className="text-xs text-[var(--text-muted)]">Not matched yet</span>
                        ) : m.status === "searching" ? (
                          <span className="inline-flex items-center gap-1.5 text-xs text-sky-400">
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            Searching catalogs...
                          </span>
                        ) : m.status === "skipped" ? (
                          <span className="text-xs text-zinc-500">Skipped</span>
                        ) : m.status === "not_found" ? (
                          <span className="text-xs text-zinc-400">No match found</span>
                        ) : m.status === "error" ? (
                          <span className="text-xs text-rose-400">
                            Failed: {m.error || "Network error"}
                          </span>
                        ) : (
                          m.bestMatch && (
                            <div className="space-y-1">
                              <div className="flex items-center gap-2">
                                <span className="text-xs font-medium text-white truncate max-w-[210px]">
                                  {m.bestMatch.title} — {m.bestMatch.artist}
                                </span>
                                {m.bestMatch.externalUrl && (
                                  <a
                                    href={m.bestMatch.externalUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-zinc-500 hover:text-[var(--accent)]"
                                  >
                                    <ExternalLink className="h-3 w-3" />
                                  </a>
                                )}
                              </div>
                              <div className="flex flex-wrap items-center gap-1.5">
                                {m.confidence && (
                                  <span
                                    className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${
                                      CONFIDENCE_STYLES[m.confidence.level]
                                    }`}
                                  >
                                    {m.confidence.score}% {m.confidence.level}
                                  </span>
                                )}
                                <span className="text-[10px] text-[var(--text-secondary)]">
                                  {m.bestMatch.providerLabel}
                                </span>
                                <span className="text-[10px] text-[var(--text-muted)]">
                                  •{" "}
                                  {m.bestMatch.downloadable
                                    ? `Downloadable (${m.bestMatch.downloadFormat || "MP3"})`
                                    : "Metadata Only"}
                                </span>
                                {m.decision && (
                                  <span
                                    className={`text-[10px] font-semibold ${
                                      m.decision === "confirmed"
                                        ? "text-[var(--accent)]"
                                        : "text-rose-400"
                                    }`}
                                  >
                                    • {m.decision === "confirmed" ? "Confirmed" : "Rejected"}
                                  </span>
                                )}
                              </div>
                            </div>
                          )
                        )}
                      </td>
                      <td className="py-3 pl-2 pr-4 align-top">
                        <div className="flex items-center justify-end gap-1">
                          {m?.status === "matched" && (
                            <>
                              <button
                                onClick={() =>
                                  setMatches((prev) => ({
                                    ...prev,
                                    [item.id]: { ...prev[item.id], decision: "confirmed" },
                                  }))
                                }
                                title="Confirm match"
                                className="p-1.5 rounded-lg text-emerald-400 hover:bg-emerald-500/15"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                              </button>
                              <button
                                onClick={() =>
                                  setMatches((prev) => ({
                                    ...prev,
                                    [item.id]: { ...prev[item.id], decision: "rejected" },
                                  }))
                                }
                                title="Reject match"
                                className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-500/15"
                              >
                                <XCircle className="h-3.5 w-3.5" />
                              </button>
                            </>
                          )}
                          <button
                            onClick={() => matchSingleTrack(item)}
                            title="Search / Retry match"
                            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-[var(--bg-elevated)]"
                          >
                            <RefreshCw className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={() =>
                              setMatches((prev) => ({
                                ...prev,
                                [item.id]: { status: "skipped" },
                              }))
                            }
                            title="Skip track"
                            className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-200 hover:bg-[var(--bg-elevated)]"
                          >
                            <SkipForward className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={() => removeImportedItem(item.id)}
                            title="Remove track"
                            className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Step 5: Download Queue Bar */}
          {queuedIds.length > 0 && (
            <div className="rounded-xl bg-[var(--bg-primary)]/70 border border-[var(--accent)]/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs">
                <p className="font-semibold text-white">
                  {queuedIds.length} verified downloadable{" "}
                  {queuedIds.length === 1 ? "track" : "tracks"} selected
                </p>
                <p className="text-[var(--text-secondary)]">
                  Downloads will be tracked with live progress in your Downloads page.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Link
                  href="/downloads"
                  className="rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] px-3.5 py-2 text-xs font-medium text-white hover:bg-[var(--bg-hover)]"
                >
                  Open Downloads ({downloads.length})
                </Link>
                <button
                  onClick={handleDownloadQueue}
                  disabled={downloadingQueue}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-contrast)] hover:bg-[var(--accent-hover)] disabled:opacity-50"
                >
                  {downloadingQueue ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Download className="h-3.5 w-3.5" />
                  )}
                  Download Selected
                </button>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
