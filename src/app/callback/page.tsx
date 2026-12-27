"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Loader2, CheckCircle2, AlertCircle } from "lucide-react";
import { exchangeSpotifyCode } from "@/lib/spotify";
import { useSonora } from "@/components/SonoraProvider";

function CallbackHandler() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { setSpotifySession, toast } = useSonora();

  const oauthError = searchParams.get("error");
  const code = searchParams.get("code");
  const state = searchParams.get("state");

  const validationError = oauthError
    ? `Spotify authorization was denied: ${oauthError}`
    : !code
      ? "No authorization code was returned from Spotify."
      : null;

  const [status, setStatus] = useState<"loading" | "success" | "error">(
    validationError ? "error" : "loading"
  );
  const [errorMessage, setErrorMessage] = useState(validationError ?? "");

  useEffect(() => {
    if (validationError || !code) return;
    let active = true;

    (async () => {
      try {
        const session = await exchangeSpotifyCode(code, state);
        if (!active) return;
        setSpotifySession(session);
        setStatus("success");
        toast("Connected to Spotify!", "success");
        window.setTimeout(() => {
          router.replace("/playlists");
        }, 900);
      } catch (err) {
        if (!active) return;
        setStatus("error");
        setErrorMessage(
          err instanceof Error ? err.message : "Failed to complete Spotify sign-in."
        );
      }
    })();

    return () => {
      active = false;
    };
  }, [validationError, code, state, router, setSpotifySession, toast]);

  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <div className="w-full max-w-md rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] p-8 text-center space-y-4">
        {status === "loading" && (
          <>
            <Loader2 className="h-9 w-9 text-[var(--accent)] animate-spin mx-auto" />
            <h1 className="text-lg font-semibold text-white">Connecting Spotify…</h1>
            <p className="text-xs text-[var(--text-secondary)]">
              Exchanging your PKCE authorization code securely in your browser.
            </p>
          </>
        )}

        {status === "success" && (
          <>
            <CheckCircle2 className="h-9 w-9 text-[var(--accent)] mx-auto" />
            <h1 className="text-lg font-semibold text-white">Spotify connected</h1>
            <p className="text-xs text-[var(--text-secondary)]">
              Redirecting to your playlists…
            </p>
          </>
        )}

        {status === "error" && (
          <>
            <AlertCircle className="h-9 w-9 text-rose-400 mx-auto" />
            <h1 className="text-lg font-semibold text-white">Connection failed</h1>
            <p className="text-xs text-rose-300 leading-relaxed">{errorMessage}</p>
            <div className="pt-2 flex justify-center gap-2">
              <Link
                href="/settings"
                className="rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-contrast)] hover:bg-[var(--accent-hover)]"
              >
                Back to Settings
              </Link>
              <Link
                href="/"
                className="rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] px-4 py-2 text-xs font-medium text-white hover:bg-[var(--bg-hover)]"
              >
                Dashboard
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default function CallbackPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center p-6">
          <Loader2 className="h-8 w-8 text-[var(--accent)] animate-spin" />
        </div>
      }
    >
      <CallbackHandler />
    </Suspense>
  );
}
