"use client";

import React, { useRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { MediaCard } from "@/components/MediaCard";
import type { MediaCard as MediaCardType } from "@/types";

interface ContentRowProps {
  title: string;
  items: MediaCardType[];
  ranked?: boolean;
  watchlistKeys?: Set<string>;
  onToggleWatchlist?: (item: MediaCardType) => void;
  onRemoveContinue?: (item: MediaCardType) => void;
}

export function ContentRow({
  title,
  items,
  ranked = false,
  watchlistKeys,
  onToggleWatchlist,
  onRemoveContinue,
}: ContentRowProps) {
  const rowRef = useRef<HTMLDivElement>(null);

  if (!items || items.length === 0) return null;

  const scroll = (dir: "left" | "right") => {
    if (!rowRef.current) return;
    const delta = dir === "left" ? -560 : 560;
    rowRef.current.scrollBy({ left: delta, behavior: "smooth" });
  };

  return (
    <section className="relative group/row py-3">
      <div className="max-w-[1440px] mx-auto px-4 md:px-10">
        <h2 className="text-lg md:text-xl font-bold text-white mb-3 tracking-tight">
          {title}
        </h2>
      </div>

      <div className="relative">
        <button
          onClick={() => scroll("left")}
          aria-label="Scroll left"
          className="hidden md:flex items-center justify-center absolute left-1 top-1/2 -translate-y-1/2 z-30 w-10 h-24 rounded-md bg-black/65 hover:bg-black/90 text-white opacity-0 group-hover/row:opacity-100 transition"
        >
          <ChevronLeft className="w-6 h-6" />
        </button>

        <div
          ref={rowRef}
          className="flex gap-3 overflow-x-auto no-scrollbar px-4 md:px-10 py-2 scroll-smooth"
        >
          {items.map((item, idx) => {
            const key = `${item.media_type}:${item.id}`;
            return (
              <MediaCard
                key={`${key}-${idx}`}
                item={item}
                rank={ranked ? idx + 1 : undefined}
                inWatchlist={watchlistKeys?.has(key)}
                onToggleWatchlist={onToggleWatchlist}
                onRemoveContinue={onRemoveContinue}
              />
            );
          })}
        </div>

        <button
          onClick={() => scroll("right")}
          aria-label="Scroll right"
          className="hidden md:flex items-center justify-center absolute right-1 top-1/2 -translate-y-1/2 z-30 w-10 h-24 rounded-md bg-black/65 hover:bg-black/90 text-white opacity-0 group-hover/row:opacity-100 transition"
        >
          <ChevronRight className="w-6 h-6" />
        </button>
      </div>
    </section>
  );
}
