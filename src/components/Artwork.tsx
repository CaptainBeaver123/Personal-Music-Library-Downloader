"use client";

import { Disc3 } from "lucide-react";
import { useState } from "react";

interface ArtworkProps {
  src?: string | null;
  alt: string;
  size?: "sm" | "md" | "lg" | "xl";
  className?: string;
}

const SIZE_CLASSES = {
  sm: "h-10 w-10 rounded-lg",
  md: "h-12 w-12 rounded-lg",
  lg: "h-16 w-16 rounded-xl",
  xl: "w-full aspect-square rounded-xl",
};

const ICON_SIZES = {
  sm: "h-4 w-4",
  md: "h-5 w-5",
  lg: "h-6 w-6",
  xl: "h-10 w-10",
};

export function Artwork({ src, alt, size = "md", className = "" }: ArtworkProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`${SIZE_CLASSES[size]} bg-gradient-to-br from-[#232730] to-[#17191f] border border-[var(--border-subtle)] flex items-center justify-center shrink-0 ${className}`}
        aria-label={alt}
      >
        <Disc3 className={`${ICON_SIZES[size]} text-zinc-500`} />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      onError={() => setFailed(true)}
      className={`${SIZE_CLASSES[size]} object-cover bg-[#1c1f26] border border-[var(--border-subtle)] shrink-0 ${className}`}
    />
  );
}
