import type {
  DiscoveryTrack,
  ProviderFilter,
  ProviderStatus,
  SearchFilter,
  UnifiedSearchResponse,
} from "@/types/music";
import { searchMusicBrainz } from "@/services/musicbrainz";
import { searchJamendo } from "@/services/jamendo";
import { searchInternetArchive } from "@/services/archive";
import { searchYouTube } from "@/providers/youtube";

export async function unifiedMusicSearch(params: {
  query: string;
  filter: SearchFilter;
  source: ProviderFilter;
  page?: number;
  pageSize?: number;
}): Promise<UnifiedSearchResponse> {
  const query = params.query.trim();
  const filter = params.filter;
  const source = params.source;
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(20, Math.max(5, params.pageSize ?? 12));

  if (!query) {
    return {
      query: "",
      filter,
      source,
      page,
      pageSize,
      results: [],
      providers: [],
      hasMore: false,
    };
  }

  const runJamendo = source === "all" || source === "jamendo";
  const runArchive = source === "all" || source === "archive";
  const runMusicBrainz = source === "all" || source === "metadata";
  const runYouTube = source === "all" || source === "youtube";

  const perProviderLimit = source === "all" ? Math.ceil(pageSize / 3) : pageSize;

  const tasks: Array<Promise<void>> = [];
  const providers: ProviderStatus[] = [];
  let jamendoTracks: DiscoveryTrack[] = [];
  let archiveTracks: DiscoveryTrack[] = [];
  let mbTracks: DiscoveryTrack[] = [];
  let ytTracks: DiscoveryTrack[] = [];

  if (runJamendo) {
    tasks.push(
      (async () => {
        try {
          const res = await searchJamendo(query, filter, page, perProviderLimit);
          jamendoTracks = res.tracks;
          providers.push({
            provider: "jamendo",
            label: "Jamendo",
            ok: res.configured,
            count: res.tracks.length,
            message: res.configured
              ? undefined
              : "Set JAMENDO_CLIENT_ID in env to enable Jamendo discovery & authorized downloads.",
          });
        } catch (err) {
          providers.push({
            provider: "jamendo",
            label: "Jamendo",
            ok: false,
            count: 0,
            message: err instanceof Error ? err.message : "Jamendo unavailable.",
          });
        }
      })()
    );
  }

  if (runArchive) {
    tasks.push(
      (async () => {
        try {
          archiveTracks = await searchInternetArchive(query, filter, page, perProviderLimit);
          providers.push({
            provider: "archive",
            label: "Internet Archive",
            ok: true,
            count: archiveTracks.length,
          });
        } catch (err) {
          providers.push({
            provider: "archive",
            label: "Internet Archive",
            ok: false,
            count: 0,
            message: err instanceof Error ? err.message : "Internet Archive unavailable.",
          });
        }
      })()
    );
  }

  if (runMusicBrainz) {
    tasks.push(
      (async () => {
        try {
          mbTracks = await searchMusicBrainz(query, filter, page, perProviderLimit);
          providers.push({
            provider: "musicbrainz",
            label: "MusicBrainz",
            ok: true,
            count: mbTracks.length,
          });
        } catch (err) {
          providers.push({
            provider: "musicbrainz",
            label: "MusicBrainz",
            ok: false,
            count: 0,
            message: err instanceof Error ? err.message : "MusicBrainz unavailable.",
          });
        }
      })()
    );
  }

  if (runYouTube) {
    tasks.push(
      (async () => {
        try {
          const res = await searchYouTube(query, filter, perProviderLimit);
          ytTracks = res.tracks;
          providers.push({
            provider: "youtube",
            label: "YouTube",
            ok: res.configured,
            count: res.tracks.length,
            message: res.configured
              ? undefined
              : "Set YOUTUBE_API_KEY in env to enable YouTube music discovery.",
          });
        } catch (err) {
          providers.push({
            provider: "youtube",
            label: "YouTube",
            ok: false,
            count: 0,
            message: err instanceof Error ? err.message : "YouTube unavailable.",
          });
        }
      })()
    );
  }

  await Promise.all(tasks);

  const combined: DiscoveryTrack[] = [];
  const maxLen = Math.max(
    jamendoTracks.length,
    archiveTracks.length,
    mbTracks.length,
    ytTracks.length
  );
  for (let i = 0; i < maxLen; i++) {
    if (jamendoTracks[i]) combined.push(jamendoTracks[i]);
    if (archiveTracks[i]) combined.push(archiveTracks[i]);
    if (ytTracks[i]) combined.push(ytTracks[i]);
    if (mbTracks[i]) combined.push(mbTracks[i]);
  }

  const hasMore =
    jamendoTracks.length >= perProviderLimit ||
    archiveTracks.length >= perProviderLimit ||
    mbTracks.length >= perProviderLimit;

  return {
    query,
    filter,
    source,
    page,
    pageSize,
    results: combined,
    providers,
    hasMore,
  };
}
