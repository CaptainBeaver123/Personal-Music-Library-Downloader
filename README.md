# SONORA — Independent Personal Music Library

A modern, lightweight, responsive web application for independent music discovery, personal music library management, custom playlists, and authorized audio downloads.

SONORA operates completely independently — **no Spotify integration, no OAuth login, no account, and no external database required**.

Built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **Lucide Icons**, and **IndexedDB**.

---

## Features

- **Independent Music Discovery** (`/search`, `/api/search`)
  - **MusicBrainz** — CC0 recording metadata (title, artist, album, release year, duration).
  - **Cover Art Archive** — official front album artwork for MusicBrainz releases.
  - **Jamendo API v3** — indie & Creative Commons music discovery with authorized MP3 downloads (when `JAMENDO_CLIENT_ID` is configured).
  - **Internet Archive** — public audio collection discovery with open-license indicators.
  - Filter by field (`Keywords`, `Song Title`, `Artist`, `Album`) and source (`All Sources`, `Jamendo`, `Internet Archive`, `Metadata Only`) with pagination.
  - Optional **local-only link identifier** that parses user-supplied Spotify track/playlist/album URLs offline (zero API requests to Spotify).
- **Authorized Download Manager** (`/downloads`, `/api/download`)
  - Supports **MP3, WAV, FLAC, M4A, and OGG**.
  - Drag-and-drop upload for locally owned audio files into IndexedDB.
  - Download progress bars, live cancellation, source & license labels, failure handling, and built-in audio preview player.
  - Metadata-only results and protected streaming domains are strictly excluded from downloads.
- **Personal Music Library** (`/library`)
  - Save discovered tracks, add manual entries, create color-coded collections/folders, add personal notes, and toggle favorites.
  - Edit track metadata & album artwork URLs anytime.
  - Sort by date added, title, artist, or album.
  - Export and restore full JSON library backups.
- **Playlist Management** (`/playlists`)
  - Create custom playlists, attach optional reference URLs, reorder via drag-and-drop or up/down buttons.
  - Export playlists to **CSV**, **JSON**, or **M3U**.
- **Dashboard & Settings** (`/`, `/settings`)
  - Independent stats (total songs, downloaded files, playlists, favorites), recent downloads, and discovery topic shortcuts.
  - Configure music source preferences, default audio format, default sort order, theme (`Graphite Dark` / `Midnight OLED`), accent colors, storage info, and cache reset.

---

## Local Setup

1. **Install dependencies**

   ```bash
   npm install
   ```

2. **Optional: Enable Jamendo API**

   ```bash
   cp .env.example .env.local
   ```

   Add your server-side `JAMENDO_CLIENT_ID` from [Jamendo Developer Portal](https://devportal.jamendo.com/). MusicBrainz, Cover Art Archive, and Internet Archive work without any API key.

3. **Run the development server**

   ```bash
   npm run dev
   ```

   Open `http://localhost:3000`.

---

## Deploy to Vercel

1. Push this repository to GitHub.
2. Import it in [Vercel](https://vercel.com/new).
3. *(Optional)* Add `JAMENDO_CLIENT_ID` as a Vercel Environment Variable.
4. Deploy — no redirect URIs or OAuth setup required.

---

## Project Structure

```text
src/
├── app/
│   ├── api/
│   │   ├── download/route.ts   # SSRF-safe proxy for authorized MP3/WAV/FLAC/M4A/OGG downloads
│   │   └── search/route.ts     # Server-side aggregator for MusicBrainz, Jamendo & Archive
│   ├── downloads/page.tsx      # Upload, authorized URL import, progress & cancel manager
│   ├── library/page.tsx        # Saved songs, metadata/artwork editor, collections & notes
│   ├── playlists/page.tsx      # Custom playlists, reorder & CSV/JSON/M3U exports
│   ├── search/page.tsx         # Independent discovery + offline link reference parser
│   ├── settings/page.tsx       # Source preferences, format defaults, theme & storage
│   ├── globals.css             # Theme tokens & Tailwind v4 styles
│   ├── layout.tsx              # Root layout
│   └── page.tsx                # Independent dashboard
├── services/
│   ├── archive.ts              # Internet Archive audio collection search
│   ├── coverart.ts             # Cover Art Archive URL helper
│   ├── jamendo.ts              # Jamendo API v3 client (server-side key)
│   ├── musicbrainz.ts          # MusicBrainz WS/2 metadata search
│   └── musicSearch.ts          # Unified search orchestrator with fallbacks
├── components/
│   ├── AddToPlaylistModal.tsx
│   ├── AppShell.tsx
│   ├── Artwork.tsx
│   └── SonoraProvider.tsx
├── lib/
│   ├── db.ts                   # Zero-dependency IndexedDB storage wrapper
│   ├── export.ts               # CSV, JSON, M3U & backup export helpers
│   ├── format.ts               # Formatting, format detection & offline URL parser
│   └── sample-data.ts          # Optional sample library entries
└── types/
    └── music.ts                # Shared TypeScript interfaces
```
