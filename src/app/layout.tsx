import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { SonoraProvider } from "@/components/SonoraProvider";
import { AppShell } from "@/components/AppShell";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-plus-jakarta",
  weight: ["400", "500", "600", "700", "800"],
});

export const metadata: Metadata = {
  title: "SONORA — Your Personal Music Library",
  description:
    "Connect Spotify, import playlists, discover tracks, organize your personal music library, and manage authorized audio files.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${plusJakarta.variable} h-full`} data-theme="dark" data-accent="green">
      <body className="min-h-full antialiased bg-[var(--bg-primary)] text-[var(--text-primary)]">
        <SonoraProvider>
          <AppShell>{children}</AppShell>
        </SonoraProvider>
      </body>
    </html>
  );
}
