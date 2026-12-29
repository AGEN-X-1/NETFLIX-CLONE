"use client";

import React from "react";
import Link from "next/link";
import { Play, Plus, Check, Star, X } from "lucide-react";
import type { MediaCard as MediaCardType } from "@/types";

interface MediaCardProps {
  item: MediaCardType;
  rank?: number;
  inWatchlist?: boolean;
  onToggleWatchlist?: (item: MediaCardType) => void;
  onRemoveContinue?: (item: MediaCardType) => void;
}

export function MediaCard({
  item,
  rank,
  inWatchlist,
  onToggleWatchlist,
  onRemoveContinue,
}: MediaCardProps) {
  const detailHref =
    item.media_type === "tv" ? `/title/tv/${item.id}` : `/title/movie/${item.id}`;
  const playHref =
    item.media_type === "tv" && item.episode_id
      ? `/watch/episode/${item.episode_id}`
      : item.media_type === "tv"
      ? `/title/tv/${item.id}`
      : `/watch/movie/${item.id}`;

  return (
    <div className="group relative flex-shrink-0 w-[170px] sm:w-[210px] md:w-[235px] transition-transform duration-300 hover:scale-105 hover:z-20">
      <div className="relative aspect-[16/10] rounded-md overflow-hidden bg-[#181818] border border-white/10 shadow-lg">
        <Link href={detailHref} className="block w-full h-full">
          <img
            src={item.backdrop_url || item.poster_url}
            alt={item.title}
            loading="lazy"
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent opacity-80 group-hover:opacity-95 transition-opacity" />
        </Link>

        {rank !== undefined && (
          <div className="absolute top-2 left-2 px-2 py-0.5 rounded bg-[#E50914] text-white text-xs font-black tracking-wide shadow">
            #{rank}
          </div>
        )}

        {onRemoveContinue && (
          <button
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onRemoveContinue(item);
            }}
            title="Remove from Continue Watching"
            className="absolute top-2 right-2 p-1 rounded-full bg-black/70 text-neutral-300 hover:text-white opacity-0 group-hover:opacity-100 transition"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}

        <div className="absolute bottom-0 left-0 right-0 p-3">
          <div className="flex items-center justify-between gap-2">
            <Link href={detailHref} className="min-w-0 flex-1">
              <h3 className="text-sm font-semibold text-white truncate">{item.title}</h3>
              <div className="flex items-center gap-2 text-[11px] text-neutral-300 mt-0.5">
                <span className="flex items-center gap-0.5 text-amber-400 font-medium">
                  <Star className="w-3 h-3 fill-amber-400" />
                  {item.rating.toFixed(1)}
                </span>
                <span>{item.release_year}</span>
                <span className="px-1 border border-white/25 rounded text-[10px]">
                  {item.age_rating}
                </span>
              </div>
            </Link>

            <div className="flex items-center gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
              <Link
                href={playHref}
                aria-label={`Play ${item.title}`}
                className="p-1.5 rounded-full bg-white text-black hover:bg-neutral-200 transition"
              >
                <Play className="w-3.5 h-3.5 fill-black" />
              </Link>
              {onToggleWatchlist && (
                <button
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    onToggleWatchlist(item);
                  }}
                  aria-label="Toggle My List"
                  className="p-1.5 rounded-full bg-black/70 border border-white/30 text-white hover:border-white transition"
                >
                  {inWatchlist ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Plus className="w-3.5 h-3.5" />
                  )}
                </button>
              )}
            </div>
          </div>

          {item.episode_title && (
            <p className="text-[11px] text-neutral-300 truncate mt-1">
              {item.episode_title}
            </p>
          )}

          {typeof item.progress_percent === "number" && item.progress_percent > 0 && (
            <div className="mt-2 h-1 w-full bg-white/20 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#E50914]"
                style={{ width: `${Math.min(100, item.progress_percent)}%` }}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
