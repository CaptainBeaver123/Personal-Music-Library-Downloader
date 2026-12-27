import type {
  SearchFilter,
  SpotifyPlaylistSummary,
  SpotifySession,
  SpotifyTrackItem,
  SpotifyUserProfile,
} from "@/types/music";

const SESSION_KEY = "sonora_spotify_session_v1";
const PKCE_VERIFIER_KEY = "sonora_spotify_pkce_verifier";
const PKCE_STATE_KEY = "sonora_spotify_pkce_state";
const CUSTOM_CLIENT_ID_KEY = "sonora_spotify_client_id";

const SPOTIFY_AUTH_URL = "https://accounts.spotify.com/authorize";
const SPOTIFY_TOKEN_URL = "https://accounts.spotify.com/api/token";
const SPOTIFY_API_BASE = "https://api.spotify.com/v1";

export const SPOTIFY_SCOPES = [
  "user-read-private",
  "user-read-email",
  "playlist-read-private",
  "playlist-read-collaborative",
  "user-library-read",
].join(" ");

export class SpotifySessionExpiredError extends Error {
  constructor(message = "Your Spotify session has expired. Please reconnect your account.") {
    super(message);
    this.name = "SpotifySessionExpiredError";
  }
}

export class SpotifyConfigError extends Error {
  constructor(message = "Spotify Client ID is not configured.") {
    super(message);
    this.name = "SpotifyConfigError";
  }
}

export function getSpotifyClientId(): string {
  if (typeof window !== "undefined") {
    const custom = window.localStorage.getItem(CUSTOM_CLIENT_ID_KEY)?.trim();
    if (custom) return custom;
  }
  const envId = process.env.NEXT_PUBLIC_SPOTIFY_CLIENT_ID?.trim() ?? "";
  if (envId === "your_spotify_client_id_here") return "";
  return envId;
}

export function saveCustomSpotifyClientId(clientId: string): void {
  if (typeof window === "undefined") return;
  const trimmed = clientId.trim();
  if (trimmed) {
    window.localStorage.setItem(CUSTOM_CLIENT_ID_KEY, trimmed);
  } else {
    window.localStorage.removeItem(CUSTOM_CLIENT_ID_KEY);
  }
}

export function hasEnvSpotifyClientId(): boolean {
  const envId = process.env.NEXT_PUBLIC_SPOTIFY_CLIENT_ID?.trim() ?? "";
  return Boolean(envId && envId !== "your_spotify_client_id_here");
}

export function getSpotifyRedirectUri(): string {
  const envUri = process.env.NEXT_PUBLIC_SPOTIFY_REDIRECT_URI?.trim();
  if (envUri) return envUri;
  if (typeof window !== "undefined") {
    return `${window.location.origin}/callback`;
  }
  return "http://127.0.0.1:3000/callback";
}

function generateRandomString(length: number): string {
  const charset = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~";
  const values = new Uint8Array(length);
  window.crypto.getRandomValues(values);
  return Array.from(values, (v) => charset[v % charset.length]).join("");
}

function base64UrlEncode(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function createCodeChallenge(verifier: string): Promise<string> {
  const data = new TextEncoder().encode(verifier);
  const digest = await window.crypto.subtle.digest("SHA-256", data);
  return base64UrlEncode(digest);
}

export function getStoredSession(): SpotifySession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SpotifySession;
    if (!parsed.accessToken || !parsed.expiresAt) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveStoredSession(session: SpotifySession): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export function clearStoredSession(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(SESSION_KEY);
  window.sessionStorage.removeItem(PKCE_VERIFIER_KEY);
  window.sessionStorage.removeItem(PKCE_STATE_KEY);
}

export function isSessionExpired(session: SpotifySession | null): boolean {
  if (!session) return true;
  return Date.now() >= session.expiresAt - 60_000;
}

export async function startSpotifyLogin(): Promise<void> {
  const clientId = getSpotifyClientId();
  if (!clientId) {
    throw new SpotifyConfigError(
      "Add your Spotify Client ID in Settings or set NEXT_PUBLIC_SPOTIFY_CLIENT_ID in your environment variables."
    );
  }

  const codeVerifier = generateRandomString(64);
  const state = generateRandomString(24);
  const codeChallenge = await createCodeChallenge(codeVerifier);
  const redirectUri = getSpotifyRedirectUri();

  window.sessionStorage.setItem(PKCE_VERIFIER_KEY, codeVerifier);
  window.sessionStorage.setItem(PKCE_STATE_KEY, state);

  const params = new URLSearchParams({
    response_type: "code",
    client_id: clientId,
    scope: SPOTIFY_SCOPES,
    redirect_uri: redirectUri,
    code_challenge_method: "S256",
    code_challenge: codeChallenge,
    state,
  });

  window.location.assign(`${SPOTIFY_AUTH_URL}?${params.toString()}`);
}

export async function exchangeSpotifyCode(code: string, state: string | null): Promise<SpotifySession> {
  const clientId = getSpotifyClientId();
  if (!clientId) {
    throw new SpotifyConfigError("Missing Spotify Client ID during callback.");
  }

  const expectedState = window.sessionStorage.getItem(PKCE_STATE_KEY);
  const codeVerifier = window.sessionStorage.getItem(PKCE_VERIFIER_KEY);

  if (!codeVerifier) {
    throw new Error("PKCE code verifier missing. Please start the Spotify login again.");
  }
  if (expectedState && state !== expectedState) {
    throw new Error("OAuth state mismatch. Please try connecting Spotify again.");
  }

  const body = new URLSearchParams({
    client_id: clientId,
    grant_type: "authorization_code",
    code,
    redirect_uri: getSpotifyRedirectUri(),
    code_verifier: codeVerifier,
  });

  const response = await fetch(SPOTIFY_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });

  window.sessionStorage.removeItem(PKCE_VERIFIER_KEY);
  window.sessionStorage.removeItem(PKCE_STATE_KEY);

  if (!response.ok) {
    const errText = await response.text().catch(() => "");
    throw new Error(`Spotify token exchange failed (${response.status}). ${errText}`);
  }

  const data = (await response.json()) as {
    access_token: string;
    token_type: string;
    expires_in: number;
    refresh_token?: string;
    scope: string;
  };

  const session: SpotifySession = {
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    tokenType: data.token_type || "Bearer",
    scope: data.scope || SPOTIFY_SCOPES,
    expiresAt: Date.now() + data.expires_in * 1000,
  };

  saveStoredSession(session);

  try {
    const user = await fetchSpotifyProfile(session.accessToken);
    session.user = user;
    saveStoredSession(session);
  } catch {
    // Non-fatal: user profile can be fetched lazily later
  }

  return session;
}

async function refreshAccessToken(session: SpotifySession): Promise<SpotifySession> {
  const clientId = getSpotifyClientId();
  if (!clientId || !session.refreshToken) {
    clearStoredSession();
    throw new SpotifySessionExpiredError();
  }

  const body = new URLSearchParams({
    grant_type: "refresh_token",
    refresh_token: session.refreshToken,
    client_id: clientId,
  });

  const response = await fetch(SPOTIFY_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });

  if (!response.ok) {
    clearStoredSession();
    throw new SpotifySessionExpiredError();
  }

  const data = (await response.json()) as {
    access_token: string;
    token_type: string;
    expires_in: number;
    refresh_token?: string;
    scope?: string;
  };

  const updated: SpotifySession = {
    ...session,
    accessToken: data.access_token,
    refreshToken: data.refresh_token ?? session.refreshToken,
    tokenType: data.token_type || session.tokenType,
    scope: data.scope || session.scope,
    expiresAt: Date.now() + data.expires_in * 1000,
  };

  saveStoredSession(updated);
  return updated;
}

export async function getValidSession(): Promise<SpotifySession> {
  const session = getStoredSession();
  if (!session) {
    throw new SpotifySessionExpiredError("Spotify is not connected.");
  }
  if (isSessionExpired(session)) {
    return refreshAccessToken(session);
  }
  return session;
}

async function spotifyFetch<T>(path: string, retryOn401 = true): Promise<T> {
  const session = await getValidSession();
  const response = await fetch(`${SPOTIFY_API_BASE}${path}`, {
    headers: {
      Authorization: `Bearer ${session.accessToken}`,
    },
  });

  if (response.status === 401 && retryOn401 && session.refreshToken) {
    await refreshAccessToken(session);
    return spotifyFetch<T>(path, false);
  }

  if (response.status === 401) {
    clearStoredSession();
    throw new SpotifySessionExpiredError();
  }

  if (!response.ok) {
    const errBody = await response.json().catch(() => ({}));
    const message =
      (errBody as { error?: { message?: string } })?.error?.message ||
      `Spotify API error (${response.status})`;
    throw new Error(message);
  }

  return (await response.json()) as T;
}

async function fetchSpotifyProfile(accessToken: string): Promise<SpotifyUserProfile> {
  const res = await fetch(`${SPOTIFY_API_BASE}/me`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) throw new Error("Failed to load Spotify profile.");
  return (await res.json()) as SpotifyUserProfile;
}

export async function getCurrentSpotifyUser(): Promise<SpotifyUserProfile> {
  const profile = await spotifyFetch<SpotifyUserProfile>("/me");
  const current = getStoredSession();
  if (current) {
    saveStoredSession({ ...current, user: profile });
  }
  return profile;
}

export async function searchSpotifyTracks(
  query: string,
  filter: SearchFilter = "all",
  limit = 20
): Promise<SpotifyTrackItem[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  let formattedQuery = trimmed;
  if (filter === "track") formattedQuery = `track:${trimmed}`;
  else if (filter === "artist") formattedQuery = `artist:${trimmed}`;
  else if (filter === "album") formattedQuery = `album:${trimmed}`;

  const params = new URLSearchParams({
    q: formattedQuery,
    type: "track",
    limit: String(limit),
  });

  const data = await spotifyFetch<{ tracks?: { items?: SpotifyTrackItem[] } }>(
    `/search?${params.toString()}`
  );
  return (data.tracks?.items ?? []).filter(Boolean);
}

export async function getUserSpotifyPlaylists(limit = 50): Promise<SpotifyPlaylistSummary[]> {
  const data = await spotifyFetch<{ items?: SpotifyPlaylistSummary[] }>(
    `/me/playlists?limit=${limit}`
  );
  return (data.items ?? []).filter(Boolean);
}

interface RawPlaylistItemEntry {
  track?: SpotifyTrackItem | null;
  item?: SpotifyTrackItem | null;
}

export async function getSpotifyPlaylistTracks(playlistId: string): Promise<SpotifyTrackItem[]> {
  const collected: SpotifyTrackItem[] = [];
  let offset = 0;
  const pageSize = 50;
  const maxPages = 6; // up to 300 tracks per import to keep client snappy

  for (let page = 0; page < maxPages; page++) {
    const data = await spotifyFetch<{
      items?: RawPlaylistItemEntry[];
      next?: string | null;
    }>(`/playlists/${encodeURIComponent(playlistId)}/items?limit=${pageSize}&offset=${offset}`).catch(
      async () =>
        spotifyFetch<{ items?: RawPlaylistItemEntry[]; next?: string | null }>(
          `/playlists/${encodeURIComponent(playlistId)}/tracks?limit=${pageSize}&offset=${offset}`
        )
    );

    const entries = data.items ?? [];
    for (const entry of entries) {
      const candidate = entry.item ?? entry.track;
      if (candidate && candidate.id && candidate.name) {
        collected.push(candidate);
      }
    }

    if (!data.next || entries.length < pageSize) break;
    offset += pageSize;
  }

  return collected;
}
