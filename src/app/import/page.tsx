"use client";

import { useMemo, useRef, useState } from "react";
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
  Plus,
  ArrowUp,
  ArrowDown,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
} from "lucide-react";
import { useSonora } from "@/components/SonoraProvider";
import { Artwork } from "@/components/Artwork";
import { createId, formatDuration, parseSpotifyReferenceUrl } from "@/lib/format";
import {
  computeMatchConfidence,
  getDownloadAvailability,
  parseCsvPlaylist,
  parseM3uPlaylist,
  parseTextTrackList,
  type AvailabilityLabel,
  type ImportedTrackItem,
  type MatchConfidence,
} from "@/lib/playlist-import";
import type {
  DiscoveryTrack,
  ParsedSpotifyLink,
  UnifiedSearchResponse,
} from "@/types/music";

type MatchStatus = "idle" | "searching" | "matched" | "not_found" | "skipped" | "error";
type SummaryFilter =
  | "all"
  | "downloadable"
  | "streaming"
  | "metadata"
  | "nomatch"
  | "review";
type SortOption = "order" | "title" | "artist" | "confidence" | "availability";

interface RankedCandidate {
  candidate: DiscoveryTrack;
  confidence: MatchConfidence;
}

interface TrackMatchState {
  status: MatchStatus;
  bestMatch?: DiscoveryTrack;
  confidence?: MatchConfidence;
  candidates?: RankedCandidate[];
  decision?: "confirmed" | "rejected";
  error?: string;
}

const CONFIDENCE_STYLES: Record<MatchConfidence["level"], string> = {
  high: "bg-emerald-500/15 text-emerald-300 border-emerald-500/25",
  medium: "bg-amber-500/15 text-amber-300 border-amber-500/25",
  low: "bg-rose-500/15 text-rose-300 border-rose-500/25",
};

const AVAILABILITY_STYLES: Record<AvailabilityLabel, string> = {
  "Download Available": "text-[var(--accent)]",
  "Streaming Only": "text-sky-400",
  "Metadata Only": "text-zinc-400",
  "License Restricted": "text-amber-400",
  Unavailable: "text-zinc-500",
};

const PAGE_SIZE = 25;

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

  const [urlInput, setUrlInput] = useState("");
  const [urlError, setUrlError] = useState<string | null>(null);
  const [parsedLink, setParsedLink] = useState<ParsedSpotifyLink | null>(null);
  const [importingUrl, setImportingUrl] = useState(false);
  const [showFallbackNotice, setShowFallbackNotice] = useState(false);

  const [importMethod, setImportMethod] = useState<"file" | "paste">("file");
  const [pastedText, setPastedText] = useState("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [playlistTitle, setPlaylistTitle] = useState("Imported Playlist");
  const [playlistCover, setPlaylistCover] = useState("");
  const [items, setItems] = useState<ImportedTrackItem[]>([]);

  // Add missing track inline form
  const [showAddForm, setShowAddForm] = useState(false);
  const [addTitle, setAddTitle] = useState("");
  const [addArtist, setAddArtist] = useState("");
  const [addAlbum, setAddAlbum] = useState("");

  // Matching & queue state
  const [matches, setMatches] = useState<Record<string, TrackMatchState>>({});
  const [isBatchMatching, setIsBatchMatching] = useState(false);
  const [batchProgress, setBatchProgress] = useState({ done: 0, total: 0 });
  const stopBatchRef = useRef(false);

  const [queuedIds, setQueuedIds] = useState<string[]>([]);
  const [downloadingQueue, setDownloadingQueue] = useState(false);

  // Filter, sort & pagination
  const [summaryFilter, setSummaryFilter] = useState<SummaryFilter>("all");
  const [sortBy, setSortBy] = useState<SortOption>("order");
  const [page, setPage] = useState(1);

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

      if (
        !parsed ||
        (parsed.type !== "playlist" && parsed.type !== "track" && parsed.type !== "album")
      ) {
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
    }, 240);
  }

  async function handleFileUpload(fileList: FileList | null) {
    const file = fileList?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const lower = file.name.toLowerCase();

      let parsed: ImportedTrackItem[] = [];
      let detectedName: string | undefined;

      if (lower.endsWith(".m3u") || lower.endsWith(".m3u8")) {
        const res = parseM3uPlaylist(text);
        parsed = res.tracks;
        detectedName = res.playlistName;
      } else {
        parsed = parseCsvPlaylist(text);
      }

      if (parsed.length === 0) {
        toast("No tracks found in file. Check CSV headers or M3U format.", "error");
        return;
      }

      setItems(parsed);
      setMatches({});
      setQueuedIds([]);
      setPage(1);
      if (detectedName) {
        setPlaylistTitle(detectedName);
      } else {
        const cleanName = file.name
          .replace(/\.(csv|m3u8?)$/i, "")
          .replace(/[_-]+/g, " ")
          .trim();
        if (cleanName) setPlaylistTitle(cleanName);
      }
      toast(`Imported ${parsed.length} tracks from ${file.name}.`, "success");
    } catch {
      toast("Could not read playlist file.", "error");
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
    setPage(1);
    toast(`Imported ${parsed.length} tracks from pasted list.`, "success");
  }

  function handleAddMissingTrack(e: React.FormEvent) {
    e.preventDefault();
    if (!addTitle.trim()) return;
    const newItem: ImportedTrackItem = {
      id: createId("imp"),
      title: addTitle.trim(),
      artist: addArtist.trim() || "Unknown Artist",
      album: addAlbum.trim(),
      durationMs: 0,
      selected: false,
    };
    setItems((prev) => [...prev, newItem]);
    setAddTitle("");
    setAddArtist("");
    setAddAlbum("");
    setShowAddForm(false);
    toast(`Added "${newItem.title}".`, "success");
  }

  function updateImportedItem(id: string, partial: Partial<ImportedTrackItem>) {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...partial } : it)));
  }

  function moveImportedItem(id: string, direction: -1 | 1) {
    setItems((prev) => {
      const idx = prev.findIndex((i) => i.id === id);
      const target = idx + direction;
      if (idx === -1 || target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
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
      if (!response.ok) throw new Error(`HTTP ${response.status}`);

      const data = (await response.json()) as UnifiedSearchResponse;
      const candidates = data.results ?? [];

      if (candidates.length === 0) {
        const notFound: TrackMatchState = { status: "not_found" };
        setMatches((prev) => ({ ...prev, [item.id]: notFound }));
        return notFound;
      }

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
        candidates: ranked.slice(0, 3),
        decision:
          top.confidence.level === "high" && !top.confidence.variantWarning
            ? "confirmed"
            : undefined,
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

  // Controlled concurrency batch matching (2 concurrent requests to respect API rate limits)
  async function handleBatchMatch() {
    if (items.length === 0) return;
    stopBatchRef.current = false;
    setIsBatchMatching(true);
    setBatchProgress({ done: 0, total: items.length });

    let cursor = 0;
    let completed = 0;
    const concurrency = 2;

    async function worker() {
      while (cursor < items.length && !stopBatchRef.current) {
        const currentItem = items[cursor++];
        if (!currentItem) break;
        if (matches[currentItem.id]?.status !== "skipped") {
          await matchSingleTrack(currentItem);
          await new Promise((r) => setTimeout(r, 200)); // polite rate-limit pacing
        }
        completed++;
        setBatchProgress({ done: completed, total: items.length });
      }
    }

    await Promise.all(Array.from({ length: concurrency }, () => worker()));
    setIsBatchMatching(false);
    toast("Batch matching finished.", "success");
  }

  function handleToggleQueue(itemId: string) {
    setQueuedIds((prev) =>
      prev.includes(itemId) ? prev.filter((id) => id !== itemId) : [...prev, itemId]
    );
  }

  async function runDownloadForIds(targetIds: string[]) {
    const eligible = targetIds
      .map((id) => ({ id, match: matches[id]?.bestMatch }))
      .filter(
        (entry): entry is { id: string; match: DiscoveryTrack } =>
          Boolean(entry.match && entry.match.downloadable && entry.match.downloadUrl)
      );

    if (eligible.length === 0) {
      toast("No tracks with verified download permission are selected.", "info");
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

  function handleDownloadEntirePlaylist() {
    const allEligible = items
      .filter(
        (i) =>
          matches[i.id]?.bestMatch?.downloadable &&
          matches[i.id]?.bestMatch?.downloadUrl &&
          matches[i.id]?.decision !== "rejected"
      )
      .map((i) => i.id);

    setQueuedIds(allEligible);
    runDownloadForIds(allEligible);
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
          releaseYear: item.releaseYear,
          externalUrl: item.sourceUrl,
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

  const downloadedUrls = useMemo(
    () =>
      new Set(
        downloads
          .filter((d) => d.status === "completed" && d.sourceUrl)
          .map((d) => d.sourceUrl!)
      ),
    [downloads]
  );

  // Summary metrics
  const matchedCount = items.filter((i) => matches[i.id]?.status === "matched").length;
  const downloadableCount = items.filter(
    (i) =>
      matches[i.id]?.status === "matched" &&
      matches[i.id]?.bestMatch?.downloadable &&
      matches[i.id]?.decision !== "rejected"
  ).length;
  const manualReviewCount = items.filter(
    (i) =>
      matches[i.id]?.status === "matched" &&
      matches[i.id]?.confidence?.level !== "high" &&
      !matches[i.id]?.decision
  ).length;
  const unavailableCount = items.filter((i) => {
    const m = matches[i.id];
    return (
      m?.status === "not_found" ||
      m?.status === "error" ||
      m?.decision === "rejected" ||
      (m?.status === "matched" && !m.bestMatch?.downloadable)
    );
  }).length;

  // Filtered + sorted + paginated tracks
  const visibleItems = useMemo(() => {
    let list = [...items];

    if (summaryFilter === "downloadable") {
      list = list.filter(
        (i) =>
          matches[i.id]?.bestMatch?.downloadable && matches[i.id]?.decision !== "rejected"
      );
    } else if (summaryFilter === "streaming") {
      list = list.filter(
        (i) => getDownloadAvailability(matches[i.id]?.bestMatch) === "Streaming Only"
      );
    } else if (summaryFilter === "metadata") {
      list = list.filter(
        (i) => getDownloadAvailability(matches[i.id]?.bestMatch) === "Metadata Only"
      );
    } else if (summaryFilter === "nomatch") {
      list = list.filter(
        (i) =>
          matches[i.id]?.status === "not_found" ||
          matches[i.id]?.status === "error" ||
          matches[i.id]?.decision === "rejected"
      );
    } else if (summaryFilter === "review") {
      list = list.filter(
        (i) =>
          matches[i.id]?.status === "matched" &&
          matches[i.id]?.confidence?.level !== "high" &&
          !matches[i.id]?.decision
      );
    }

    if (sortBy === "title") list.sort((a, b) => a.title.localeCompare(b.title));
    else if (sortBy === "artist") list.sort((a, b) => a.artist.localeCompare(b.artist));
    else if (sortBy === "confidence") {
      list.sort(
        (a, b) =>
          (matches[b.id]?.confidence?.score ?? -1) -
          (matches[a.id]?.confidence?.score ?? -1)
      );
    } else if (sortBy === "availability") {
      list.sort(
        (a, b) =>
          Number(Boolean(matches[b.id]?.bestMatch?.downloadable)) -
          Number(Boolean(matches[a.id]?.bestMatch?.downloadable))
      );
    }

    return list;
  }, [items, matches, summaryFilter, sortBy, downloadedUrls]);

  const totalPages = Math.max(1, Math.ceil(visibleItems.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedItems = visibleItems.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <div className="space-y-6 pb-8">
      <div className="space-y-1">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
          Import Playlist
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Bring your favorite music into SONORA. Paste a link, import CSV/M3U files, match
          independent sources, and download authorized tracks.
        </p>
      </div>

      {/* Step 1: Spotify Link Reference Input */}
      <section className="rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Link2 className="h-4 w-4 text-[var(--accent)]" />
          <h2 className="text-sm font-semibold text-white">
            1. Paste Playlist Link (Reference Only)
          </h2>
        </div>

        <form onSubmit={handleValidateUrl} className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={urlInput}
            onChange={(e) => {
              setUrlInput(e.target.value);
              setUrlError(null);
            }}
            placeholder="https://open.spotify.com/playlist/PLAYLIST_ID"
            className="flex-1 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] px-4 py-3 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[var(--accent)]"
          />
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
          Recognizes Spotify playlist, track, and album links locally. No Spotify API,
          OAuth, scraping, or stream extraction is used.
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
                Detected {parsedLink.type} ID:{" "}
                <code className="text-white">{parsedLink.id}</code>
              </p>
              <p>
                Playlist information could not be retrieved automatically. Import a CSV/M3U
                file or paste your track list below.
              </p>
            </div>
          </div>
        )}
      </section>

      {/* Step 2: Compliant Metadata Import (CSV / M3U / Paste) */}
      <section className="rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-white">2. Import Track Metadata</h2>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setImportMethod("file")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                importMethod === "file"
                  ? "bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--accent)]/30"
                  : "bg-[var(--bg-primary)] text-[var(--text-secondary)] border border-[var(--border-subtle)] hover:text-white"
              }`}
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              CSV / M3U File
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

        {importMethod === "file" ? (
          <div
            onClick={() => fileInputRef.current?.click()}
            className="rounded-xl border-2 border-dashed border-[var(--border-strong)] bg-[var(--bg-primary)]/40 hover:border-[var(--accent)]/60 p-6 text-center cursor-pointer transition-colors"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.m3u,.m3u8,text/csv,audio/x-mpegurl"
              className="hidden"
              onChange={(e) => {
                handleFileUpload(e.target.files);
                e.target.value = "";
              }}
            />
            <Upload className="h-6 w-6 text-[var(--accent)] mx-auto mb-2" />
            <p className="text-sm font-medium text-white">Upload CSV or M3U playlist file</p>
            <p className="text-xs text-[var(--text-secondary)] mt-1">
              Supports Exportify/Spotify CSV exports, SONORA CSV backups, and `.m3u` /
              `.m3u8` files.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            <textarea
              rows={6}
              value={pastedText}
              onChange={(e) => setPastedText(e.target.value)}
              placeholder={`Paste one song per line:\nArtist - Song Title\n1. Radiohead - Daydreaming\nTrack Name by Artist Name`}
              className="w-full rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] px-4 py-3 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-[var(--accent)] font-mono"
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

      {/* Step 3 & 4: Imported Playlist View, Matching Engine & Batch Download */}
      {items.length > 0 && (
        <section className="rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] p-5 sm:p-6 space-y-5">
          {/* Header */}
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
                  <span>{items.length} total tracks</span>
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
                  Match All Sources
                </button>
              )}
              <button
                onClick={() => setShowAddForm((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-strong)] px-3.5 py-2 text-xs font-medium text-white hover:bg-[var(--bg-hover)]"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Track
              </button>
              <button
                onClick={handleSaveAsPlaylist}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-strong)] px-3.5 py-2 text-xs font-medium text-white hover:bg-[var(--bg-hover)]"
              >
                <Save className="h-3.5 w-3.5" />
                Save Playlist
              </button>
            </div>
          </div>

          {/* Add Missing Track Form */}
          {showAddForm && (
            <form
              onSubmit={handleAddMissingTrack}
              className="rounded-xl bg-[var(--bg-primary)]/60 border border-[var(--border-strong)] p-3.5 flex flex-col sm:flex-row gap-2"
            >
              <input
                type="text"
                value={addTitle}
                onChange={(e) => setAddTitle(e.target.value)}
                placeholder="Song title *"
                required
                className="flex-1 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] px-3 py-2 text-xs text-white focus:outline-none focus:border-[var(--accent)]"
              />
              <input
                type="text"
                value={addArtist}
                onChange={(e) => setAddArtist(e.target.value)}
                placeholder="Artist"
                className="flex-1 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] px-3 py-2 text-xs text-white focus:outline-none focus:border-[var(--accent)]"
              />
              <input
                type="text"
                value={addAlbum}
                onChange={(e) => setAddAlbum(e.target.value)}
                placeholder="Album"
                className="flex-1 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] px-3 py-2 text-xs text-white focus:outline-none focus:border-[var(--accent)]"
              />
              <button
                type="submit"
                className="rounded-lg bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-contrast)] shrink-0"
              >
                Add
              </button>
            </form>
          )}

          {/* Summary KPI Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            <div className="rounded-xl bg-[var(--bg-primary)]/60 border border-[var(--border-subtle)] p-3">
              <p className="text-[11px] text-[var(--text-secondary)]">Total Tracks</p>
              <p className="text-lg font-bold text-white tabular-nums">{items.length}</p>
            </div>
            <div className="rounded-xl bg-[var(--bg-primary)]/60 border border-[var(--border-subtle)] p-3">
              <p className="text-[11px] text-[var(--text-secondary)]">Matched</p>
              <p className="text-lg font-bold text-emerald-400 tabular-nums">{matchedCount}</p>
            </div>
            <div className="rounded-xl bg-[var(--bg-primary)]/60 border border-[var(--border-subtle)] p-3">
              <p className="text-[11px] text-[var(--text-secondary)]">Authorized Downloads</p>
              <p className="text-lg font-bold text-[var(--accent)] tabular-nums">
                {downloadableCount}
              </p>
            </div>
            <div className="rounded-xl bg-[var(--bg-primary)]/60 border border-[var(--border-subtle)] p-3">
              <p className="text-[11px] text-[var(--text-secondary)]">Manual Review</p>
              <p className="text-lg font-bold text-amber-400 tabular-nums">
                {manualReviewCount}
              </p>
            </div>
            <div className="rounded-xl bg-[var(--bg-primary)]/60 border border-[var(--border-subtle)] p-3 col-span-2 sm:col-span-1">
              <p className="text-[11px] text-[var(--text-secondary)]">Unavailable</p>
              <p className="text-lg font-bold text-zinc-400 tabular-nums">
                {unavailableCount}
              </p>
            </div>
          </div>

          {/* Filters & Sort */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: "all", label: "All Tracks" },
                  { id: "downloadable", label: "Download Available" },
                  { id: "review", label: "Manual Review" },
                  { id: "unavailable", label: "Unavailable" },
                  { id: "downloaded", label: "Downloaded" },
                ] as Array<{ id: SummaryFilter; label: string }>
              ).map((f) => (
                <button
                  key={f.id}
                  onClick={() => {
                    setSummaryFilter(f.id);
                    setPage(1);
                  }}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                    summaryFilter === f.id
                      ? "bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--accent)]/30"
                      : "bg-[var(--bg-primary)] text-[var(--text-secondary)] border border-[var(--border-subtle)] hover:text-white"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] px-3 py-1.5 text-xs text-white focus:outline-none focus:border-[var(--accent)]"
              aria-label="Sort imported tracks"
            >
              <option value="order">Sort: Import Order</option>
              <option value="title">Sort: Track Title</option>
              <option value="artist">Sort: Artist</option>
              <option value="confidence">Sort: Matching Confidence</option>
              <option value="availability">Sort: Download Availability</option>
            </select>
          </div>

          {/* Track List Table */}
          <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[var(--bg-primary)]/60 border-b border-[var(--border-subtle)] text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  <th className="py-2.5 pl-4 pr-2 w-8"></th>
                  <th className="py-2.5 px-3">Imported Track (Editable)</th>
                  <th className="py-2.5 px-3">Match & Availability</th>
                  <th className="py-2.5 pl-2 pr-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {paginatedItems.map((item) => {
                  const m = matches[item.id];
                  const availability = getDownloadAvailability(m?.bestMatch);
                  const canDownload = Boolean(
                    m?.bestMatch?.downloadable &&
                      m.bestMatch.downloadUrl &&
                      m.decision !== "rejected"
                  );
                  const isQueued = queuedIds.includes(item.id);
                  const isDownloaded = Boolean(
                    m?.bestMatch?.downloadUrl &&
                      downloadedUrls.has(m.bestMatch.downloadUrl)
                  );

                  return (
                    <tr key={item.id} className="hover:bg-[var(--bg-hover)]/40">
                      <td className="py-3 pl-4 pr-2 align-top">
                        <input
                          type="checkbox"
                          disabled={!canDownload}
                          checked={isQueued}
                          onChange={() => handleToggleQueue(item.id)}
                          className="accent-[var(--accent)] mt-1 disabled:opacity-30"
                          aria-label={`Select ${item.title}`}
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
                      <td className="py-3 px-3 align-top min-w-[240px]">
                        {!m || m.status === "idle" ? (
                          <span className="text-xs text-[var(--text-muted)]">Waiting</span>
                        ) : m.status === "searching" ? (
                          <span className="inline-flex items-center gap-1.5 text-xs text-sky-400">
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            Matching...
                          </span>
                        ) : m.status === "skipped" ? (
                          <span className="text-xs text-zinc-500">Skipped</span>
                        ) : m.status === "not_found" ? (
                          <span className="text-xs text-zinc-400">No Match • Unavailable</span>
                        ) : m.status === "error" ? (
                          <span className="text-xs text-rose-400">
                            Failed: {m.error || "Network error"}
                          </span>
                        ) : (
                          m.bestMatch && (
                            <div className="space-y-1">
                              <div className="flex items-center gap-2">
                                <span className="text-xs font-medium text-white truncate max-w-[220px]">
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
                                    {m.confidence.label} ({m.confidence.score}%)
                                  </span>
                                )}
                                <span className="text-[10px] text-[var(--text-secondary)]">
                                  {m.bestMatch.providerLabel}
                                </span>
                                <span
                                  className={`text-[10px] font-medium ${AVAILABILITY_STYLES[availability]}`}
                                >
                                  • {availability}
                                  {m.bestMatch.downloadFormat
                                    ? ` (${m.bestMatch.downloadFormat})`
                                    : ""}
                                </span>
                                {isDownloaded && (
                                  <span className="text-[10px] font-semibold text-emerald-400">
                                    • Downloaded
                                  </span>
                                )}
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
                              {m.confidence?.variantWarning && (
                                <p className="inline-flex items-center gap-1 text-[10px] text-amber-300">
                                  <AlertTriangle className="h-3 w-3 shrink-0" />
                                  {m.confidence.variantWarning}
                                </p>
                              )}
                            </div>
                          )
                        )}
                      </td>
                      <td className="py-3 pl-2 pr-4 align-top">
                        <div className="flex items-center justify-end gap-0.5">
                          <button
                            onClick={() => moveImportedItem(item.id, -1)}
                            title="Move up"
                            className="p-1.5 rounded-lg text-zinc-500 hover:text-white hover:bg-[var(--bg-elevated)] hidden sm:inline-flex"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={() => moveImportedItem(item.id, 1)}
                            title="Move down"
                            className="p-1.5 rounded-lg text-zinc-500 hover:text-white hover:bg-[var(--bg-elevated)] hidden sm:inline-flex"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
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
                            title="Retry match"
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

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between text-xs pt-1">
              <span className="text-[var(--text-secondary)]">
                Page {safePage} of {totalPages} ({visibleItems.length} shown)
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={safePage <= 1}
                  className="inline-flex items-center gap-1 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] px-3 py-1.5 text-white disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Prev
                </button>
                <button
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={safePage >= totalPages}
                  className="inline-flex items-center gap-1 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] px-3 py-1.5 text-white disabled:opacity-40"
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* Bottom Batch Download Action Bar */}
          <div className="rounded-xl bg-[var(--bg-primary)]/70 border border-[var(--border-strong)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs">
              <p className="font-semibold text-white">
                {queuedIds.length} selected • {downloadableCount} authorized downloads
                available
              </p>
              <p className="text-[var(--text-secondary)]">
                Only tracks with verified download permission are included.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/downloads"
                className="rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] px-3.5 py-2 text-xs font-medium text-white hover:bg-[var(--bg-hover)]"
              >
                Downloads ({downloads.length})
              </Link>
              <button
                onClick={handleDownloadEntirePlaylist}
                disabled={downloadingQueue || downloadableCount === 0}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-contrast)] hover:bg-[var(--accent-hover)] disabled:opacity-40"
              >
                <Download className="h-3.5 w-3.5" />
                Download All Available
              </button>
              <button
                onClick={() => runDownloadForIds(queuedIds)}
                disabled={downloadingQueue || queuedIds.length === 0}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-contrast)] hover:bg-[var(--accent-hover)] disabled:opacity-40"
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
        </section>
      )}
    </div>
  );
}
