import { NextRequest, NextResponse } from "next/server";

const MAX_BYTES = 50 * 1024 * 1024; // 50 MB safety cap

const BLOCKED_HOST_PATTERNS = [
  "spotify.com",
  "scdn.co",
  "spotifycdn.com",
  "youtube.com",
  "youtu.be",
  "googlevideo.com",
  "music.apple.com",
  "tidal.com",
  "deezer.com",
  "soundcloud.com",
];

function isPrivateOrLocalHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (
    lower === "localhost" ||
    lower === "0.0.0.0" ||
    lower === "::1" ||
    lower.endsWith(".local") ||
    lower.endsWith(".internal")
  ) {
    return true;
  }
  const ipv4Match = lower.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const [, aStr, bStr] = ipv4Match;
    const a = Number(aStr);
    const b = Number(bStr);
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
  }
  return false;
}

function isAllowedAudioExtension(pathname: string): string | null {
  const lower = pathname.toLowerCase();
  if (lower.endsWith(".mp3")) return "audio/mpeg";
  if (lower.endsWith(".wav")) return "audio/wav";
  if (lower.endsWith(".flac")) return "audio/flac";
  if (lower.endsWith(".m4a")) return "audio/mp4";
  if (lower.endsWith(".ogg") || lower.endsWith(".oga")) return "audio/ogg";
  return null;
}

function isAllowedAudioMime(contentType: string): boolean {
  const mime = contentType.toLowerCase();
  return (
    mime.includes("audio/mpeg") ||
    mime.includes("audio/mp3") ||
    mime.includes("audio/wav") ||
    mime.includes("audio/x-wav") ||
    mime.includes("audio/wave") ||
    mime.includes("audio/flac") ||
    mime.includes("audio/x-flac") ||
    mime.includes("audio/mp4") ||
    mime.includes("audio/m4a") ||
    mime.includes("audio/x-m4a") ||
    mime.includes("audio/aac") ||
    mime.includes("audio/ogg") ||
    mime.includes("audio/vorbis") ||
    mime.includes("audio/opus")
  );
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { url?: string };
    const rawUrl = body.url?.trim();
    if (!rawUrl) {
      return NextResponse.json({ error: "Please provide a direct audio URL." }, { status: 400 });
    }

    let parsed: URL;
    try {
      parsed = new URL(rawUrl);
    } catch {
      return NextResponse.json({ error: "Invalid URL format." }, { status: 400 });
    }

    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return NextResponse.json(
        { error: "Only HTTP and HTTPS URLs are supported." },
        { status: 400 }
      );
    }

    if (isPrivateOrLocalHostname(parsed.hostname)) {
      return NextResponse.json(
        { error: "Local or private network URLs are not permitted." },
        { status: 400 }
      );
    }

    const host = parsed.hostname.toLowerCase();
    if (BLOCKED_HOST_PATTERNS.some((domain) => host === domain || host.endsWith(`.${domain}`))) {
      return NextResponse.json(
        {
          error:
            "This domain is a protected streaming platform. Only direct downloads for audio files you own or have permission to download are supported.",
        },
        { status: 403 }
      );
    }

    const extMime = isAllowedAudioExtension(parsed.pathname);

    const upstream = await fetch(parsed.toString(), {
      method: "GET",
      redirect: "follow",
      headers: {
        "User-Agent": "SONORA-Personal-Library/1.0",
      },
    });

    if (!upstream.ok) {
      return NextResponse.json(
        { error: `Remote server returned HTTP ${upstream.status}.` },
        { status: 502 }
      );
    }

    // Re-check final hostname after redirects
    if (upstream.url) {
      try {
        const finalUrl = new URL(upstream.url);
        if (
          isPrivateOrLocalHostname(finalUrl.hostname) ||
          BLOCKED_HOST_PATTERNS.some(
            (d) => finalUrl.hostname === d || finalUrl.hostname.endsWith(`.${d}`)
          )
        ) {
          return NextResponse.json(
            { error: "Redirect target is not permitted." },
            { status: 403 }
          );
        }
      } catch {
        // ignore unparseable redirect URL
      }
    }

    const contentType = upstream.headers.get("content-type") || "";
    const contentLengthHeader = upstream.headers.get("content-length");
    if (contentLengthHeader && Number(contentLengthHeader) > MAX_BYTES) {
      return NextResponse.json(
        { error: "File exceeds the 50 MB import limit." },
        { status: 413 }
      );
    }

    if (!isAllowedAudioMime(contentType) && !extMime) {
      return NextResponse.json(
        {
          error:
            "URL does not appear to be a supported direct audio file (MP3, WAV, FLAC, or M4A).",
        },
        { status: 415 }
      );
    }

    const arrayBuffer = await upstream.arrayBuffer();
    if (arrayBuffer.byteLength > MAX_BYTES) {
      return NextResponse.json(
        { error: "File exceeds the 50 MB import limit." },
        { status: 413 }
      );
    }

    const pathPart = parsed.pathname.split("/").pop() || "audio-file.mp3";
    const safeFileName = decodeURIComponent(pathPart).replace(/[^a-zA-Z0-9._ -]/g, "_");
    const responseMime = isAllowedAudioMime(contentType) ? contentType : extMime || "audio/mpeg";

    return new NextResponse(arrayBuffer, {
      status: 200,
      headers: {
        "Content-Type": responseMime,
        "Content-Length": String(arrayBuffer.byteLength),
        "X-Sonora-Filename": safeFileName,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to fetch authorized audio file.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
