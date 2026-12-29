"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Navbar } from "@/components/Navbar";
import { MediaCard } from "@/components/MediaCard";
import { useAuth } from "@/hooks/useAuth";
import { apiFetch } from "@/lib/api";
import type { MediaCard as MediaCardType } from "@/types";

export default function MyListPage() {
  const { user, activeProfile, loading: authLoading } = useAuth();
  const router = useRouter();
  const [items, setItems] = useState<MediaCardType[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!authLoading && !user) router.replace("/login");
  }, [user, authLoading, router]);

  const loadList = useCallback(async () => {
    if (!user || !activeProfile) return;
    setLoading(true);
    try {
      const data = await apiFetch<MediaCardType[]>("/watchlist");
      setItems(data);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [user, activeProfile]);

  useEffect(() => {
    loadList();
  }, [loadList]);

  const handleRemove = async (item: MediaCardType) => {
    await apiFetch(`/watchlist/${item.media_type}/${item.id}`, { method: "DELETE" });
    setItems((prev) =>
      prev.filter((i) => !(i.id === item.id && i.media_type === item.media_type))
    );
  };

  if (authLoading || !user) return <div className="min-h-screen bg-[#0a0a0a]" />;

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white">
      <Navbar />
      <main className="max-w-[1440px] mx-auto px-4 md:px-10 pt-24 pb-16">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl md:text-3xl font-bold">
            My List {activeProfile ? `— ${activeProfile.name}` : ""}
          </h1>
          <span className="text-sm text-neutral-400">{items.length} titles</span>
        </div>

        {loading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4 animate-pulse">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="aspect-[16/10] bg-neutral-800 rounded-md" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="py-20 text-center space-y-4">
            <p className="text-neutral-400">Your watchlist is empty.</p>
            <Link
              href="/browse"
              className="inline-block px-5 py-2.5 rounded bg-[#E50914] text-white text-sm font-semibold"
            >
              Explore Titles
            </Link>
          </div>
        ) : (
          <div className="flex flex-wrap gap-4">
            {items.map((item) => (
              <MediaCard
                key={`${item.media_type}:${item.id}`}
                item={item}
                inWatchlist={true}
                onToggleWatchlist={handleRemove}
              />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
