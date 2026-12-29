"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Info, Play, Plus } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { ContentRow } from "@/components/ContentRow";
import { SkeletonRow } from "@/components/SkeletonRow";
import { useAuth } from "@/hooks/useAuth";
import { apiFetch } from "@/lib/api";
import type { HomeCatalog, MediaCard } from "@/types";

export default function BrowsePage() {
  const { user, activeProfile, loading: authLoading } = useAuth();
  const router = useRouter();
  const [catalog, setCatalog] = useState<HomeCatalog | null>(null);
  const [watchlistKeys, setWatchlistKeys] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace("/login");
    }
  }, [user, authLoading, router]);

  const loadData = useCallback(async () => {
    if (!user || !activeProfile) return;
    setLoading(true);
    try {
      const [home, myList] = await Promise.all([
        apiFetch<HomeCatalog>("/catalog/home"),
        apiFetch<MediaCard[]>("/watchlist"),
      ]);
      setCatalog(home);
      setWatchlistKeys(new Set(myList.map((i) => `${i.media_type}:${i.id}`)));
    } catch {
      // handled via empty state
    } finally {
      setLoading(false);
    }
  }, [user, activeProfile]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleToggleWatchlist = async (item: MediaCard) => {
    const key = `${item.media_type}:${item.id}`;
    const exists = watchlistKeys.has(key);
    try {
      if (exists) {
        await apiFetch(`/watchlist/${item.media_type}/${item.id}`, { method: "DELETE" });
        setWatchlistKeys((prev) => {
          const next = new Set(prev);
          next.delete(key);
          return next;
        });
      } else {
        await apiFetch("/watchlist", {
          method: "POST",
          body: JSON.stringify({ media_type: item.media_type, content_id: item.id }),
        });
        setWatchlistKeys((prev) => new Set(prev).add(key));
      }
    } catch {
      // ignore
    }
  };

  const handleRemoveContinue = async (item: MediaCard) => {
    const targetType = item.episode_id ? "episode" : "movie";
    const targetId = item.episode_id || item.id;
    try {
      await apiFetch(`/stream/progress/${targetType}/${targetId}`, { method: "DELETE" });
      await loadData();
    } catch {
      // ignore
    }
  };

  if (authLoading || !user) {
    return <div className="min-h-screen bg-[#0a0a0a]" />;
  }

  const featured = catalog?.featured;
  const featuredPlayHref = featured
    ? featured.media_type === "tv"
      ? `/title/tv/${featured.id}`
      : `/watch/movie/${featured.id}`
    : "/browse";
  const featuredDetailHref = featured
    ? `/title/${featured.media_type}/${featured.id}`
    : "/browse";
  const featuredInList = featured
    ? watchlistKeys.has(`${featured.media_type}:${featured.id}`)
    : false;

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white pb-16">
      <Navbar />

      {/* Featured Cinematic Hero */}
      {featured && (
        <section className="relative h-[78vh] min-h-[520px] flex items-end pb-14 pt-24 overflow-hidden">
          <img
            src={featured.backdrop_url}
            alt={featured.title}
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0a0a0a] via-[#0a0a0a]/45 to-black/35" />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0a0a0a]/95 via-[#0a0a0a]/55 to-transparent" />

          <div className="relative z-10 max-w-[1440px] mx-auto px-4 md:px-10 w-full">
            <div className="max-w-xl space-y-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-neutral-300 uppercase tracking-wider">
                <span className="px-2 py-0.5 rounded bg-[#E50914] text-white">Featured</span>
                <span>{featured.release_year}</span>
                <span>•</span>
                <span>{featured.age_rating}</span>
                <span>•</span>
                <span>★ {featured.rating.toFixed(1)}</span>
              </div>

              <h1 className="text-4xl sm:text-5xl font-black tracking-tight">
                {featured.title}
              </h1>

              <p className="text-sm sm:text-base text-neutral-200 line-clamp-3 leading-relaxed">
                {featured.description}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link
                  href={featuredPlayHref}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded bg-white hover:bg-neutral-200 text-black font-bold text-sm transition"
                >
                  <Play className="w-4 h-4 fill-black" />
                  Play
                </Link>
                <Link
                  href={featuredDetailHref}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded bg-white/20 hover:bg-white/30 text-white font-semibold text-sm backdrop-blur transition"
                >
                  <Info className="w-4 h-4" />
                  More Info
                </Link>
                <button
                  onClick={() => handleToggleWatchlist(featured)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded border border-white/30 hover:border-white text-white text-sm font-medium transition"
                >
                  {featuredInList ? (
                    <>
                      <Check className="w-4 h-4 text-emerald-400" />
                      In My List
                    </>
                  ) : (
                    <>
                      <Plus className="w-4 h-4" />
                      My List
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Dynamic Content Rows */}
      <div className="-mt-6 relative z-20 space-y-2">
        {loading ? (
          <>
            <SkeletonRow />
            <SkeletonRow />
            <SkeletonRow />
          </>
        ) : (
          catalog?.rows.map((row) => (
            <ContentRow
              key={row.key}
              title={row.title}
              items={row.items}
              ranked={row.key === "top_10"}
              watchlistKeys={watchlistKeys}
              onToggleWatchlist={handleToggleWatchlist}
              onRemoveContinue={
                row.key === "continue_watching" ? handleRemoveContinue : undefined
              }
            />
          ))
        )}
      </div>
    </div>
  );
}
