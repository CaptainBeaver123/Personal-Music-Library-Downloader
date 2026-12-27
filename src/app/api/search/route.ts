import { NextRequest, NextResponse } from "next/server";
import { unifiedMusicSearch } from "@/services/musicSearch";
import type { ProviderFilter, SearchFilter } from "@/types/music";

const VALID_FILTERS = new Set<SearchFilter>(["all", "track", "artist", "album"]);
const VALID_SOURCES = new Set<ProviderFilter>([
  "all",
  "jamendo",
  "archive",
  "youtube",
  "metadata",
]);

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const query = (sp.get("q") ?? "").trim();
    const rawFilter = (sp.get("filter") ?? "all") as SearchFilter;
    const rawSource = (sp.get("source") ?? "all") as ProviderFilter;
    const page = Number(sp.get("page") ?? "1") || 1;

    const filter: SearchFilter = VALID_FILTERS.has(rawFilter) ? rawFilter : "all";
    const source: ProviderFilter = VALID_SOURCES.has(rawSource) ? rawSource : "all";

    if (!query) {
      return NextResponse.json(
        {
          query: "",
          filter,
          source,
          page: 1,
          pageSize: 12,
          results: [],
          providers: [],
          hasMore: false,
        },
        { status: 200 }
      );
    }

    const payload = await unifiedMusicSearch({
      query,
      filter,
      source,
      page,
      pageSize: 12,
    });

    return NextResponse.json(payload, {
      status: 200,
      headers: {
        "Cache-Control": "s-maxage=60, stale-while-revalidate=120",
      },
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to search independent music catalogs.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
