# SONORA — Your Personal Music Library

A modern, lightweight, responsive web application for organizing your personal music library, connecting Spotify via OAuth Authorization Code with PKCE, importing playlists, and managing legally owned/authorized audio files (MP3, WAV, FLAC, M4A).

Built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **Lucide Icons**, **IndexedDB**, and the official **Spotify Web API**.

---

## Features

- **Spotify Integration (Official Web API + OAuth PKCE)**
  - No client secret is ever exposed in browser code.
  - Automatic token refresh and expired-session detection.
  - Search Spotify's catalog by keyword, song title, artist, or album.
  - Import personal playlists with album artwork, track durations, and Spotify links.
- **Personal Music Library (IndexedDB)**
  - Save favorite songs and create custom collections/folders.
  - Add personal notes to any track.
  - Sort by date added, title, or artist.
  - Export and restore full JSON library backups.
- **Playlist Management**
  - Create custom playlists or sync imported Spotify playlists.
  - Reorder tracks via drag-and-drop or up/down buttons.
  - Export playlist metadata to **CSV**, **JSON**, or **M3U**.
- **Authorized Audio Downloads**
  - Upload locally owned **MP3, WAV, FLAC, or M4A** files directly into IndexedDB.
  - Import audio from authorized direct download URLs (with SSRF protection, 50 MB cap, and strict exclusion of protected streaming domains).
  - Built-in lightweight audio preview player and one-click local download.
- **Theme & Settings**
  - Graphite Dark (`#101114`) and Midnight OLED themes with selectable accent colors (Spotify Green `#1DB954`, Apple Coral, Ocean Blue, Warm Amber).
  - Clear local cache and disconnect Spotify anytime.

> **Compliance Notice:** SONORA strictly uses the official Spotify Web API for metadata, search, and playlist organization. It does **not** extract, record, rip, or download protected audio streams from Spotify or any DRM-restricted platform.

---

## Local Setup

1. **Install dependencies**

   ```bash
   npm install
   ```

2. **Configure Spotify Developer App**

   - Go to the [Spotify Developer Dashboard](https://developer.spotify.com/dashboard) and create an app.
   - Copy your **Client ID** (do **not** copy your Client Secret into frontend env vars).
   - Add your Redirect URI under **App Settings → Redirect URIs**:
     - Local development: `http://127.0.0.1:3000/callback`
     - Production (Vercel): `https://your-app.vercel.app/callback`

3. **Create `.env.local`**

   ```bash
   cp .env.example .env.local
   ```

   Edit `.env.local`:

   ```env
   NEXT_PUBLIC_SPOTIFY_CLIENT_ID=your_spotify_client_id_here
   # Optional (defaults to <current-origin>/callback)
   NEXT_PUBLIC_SPOTIFY_REDIRECT_URI=
   ```

   *Tip: You can also paste your public Spotify Client ID directly inside the **Settings** page for quick testing without restarting the server.*

4. **Run the development server**

   ```bash
   npm run dev
   ```

   Open `http://127.0.0.1:3000` (or `http://localhost:3000` matching the Redirect URI you registered on Spotify).

---

## Deploy to Vercel

1. Push this repository to GitHub.
2. Import the repository in [Vercel](https://vercel.com/new).
3. Add the environment variable:
   - `NEXT_PUBLIC_SPOTIFY_CLIENT_ID` = your Spotify App's public Client ID.
   - *(Optional)* `NEXT_PUBLIC_SPOTIFY_REDIRECT_URI` = `https://your-project.vercel.app/callback`
4. Deploy!
5. Add the exact Vercel callback URL (`https://your-project.vercel.app/callback`) to your Spotify Developer App's **Redirect URIs**.

---

## Project Structure

```text
src/
├── app/
│   ├── api/download/route.ts   # Safe proxy for authorized direct MP3/WAV/FLAC/M4A downloads
│   ├── callback/page.tsx       # Spotify OAuth PKCE callback handler
│   ├── downloads/page.tsx      # Local uploads, authorized URL import & file history
│   ├── library/page.tsx        # Saved songs, favorites, collections & personal notes
│   ├── playlists/page.tsx      # Spotify imports, custom playlists, reorder & CSV/JSON/M3U export
│   ├── search/page.tsx         # Official Spotify catalog search
│   ├── settings/page.tsx       # Spotify OAuth settings, theme preferences & cache management
│   ├── globals.css             # Theme tokens & Tailwind v4 styles
│   ├── layout.tsx              # Root layout with font & providers
│   └── page.tsx                # Main Dashboard
├── components/
│   ├── AddToPlaylistModal.tsx  # Reusable playlist assignment modal
│   ├── AppShell.tsx            # Responsive sidebar, mobile drawer & mini audio player
│   ├── Artwork.tsx             # Album artwork component with clean fallback
│   └── SonoraProvider.tsx      # IndexedDB state, Spotify session, toasts & audio player context
├── lib/
│   ├── db.ts                   # Zero-dependency IndexedDB storage wrapper
│   ├── export.ts               # CSV, JSON, M3U & backup export helpers
│   ├── format.ts               # Duration, byte size, date & filename helpers
│   ├── sample-data.ts          # Optional sample library metadata for empty-state exploration
│   └── spotify.ts              # Spotify OAuth PKCE & Web API client
└── types/
    └── music.ts                # Shared TypeScript interfaces
```
