"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Search as SearchIcon, History } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { MediaCard } from "@/components/MediaCard";
import { useAuth } from "@/hooks/useAuth";
import { apiFetch } from "@/lib/api";
import type { Genre, MediaCard as MediaCardType } from "@/types";

function SearchContent() {
  const searchParams = useSearchParams();
  const { user } = useAuth();

  const initialType = searchParams.get("type") || "";
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [genre, setGenre] = useState("");
  const [mediaType, setMediaType] = useState(initialType);
  const [sort, setSort] = useState("popularity");
  const [genres, setGenres] = useState<Genre[]>([]);
  const [history, setHistory] = useState<string[]>([]);
  const [results, setResults] = useState<MediaCardType[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setMediaType(searchParams.get("type") || "");
  }, [searchParams]);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(query), 300);
    return () => clearTimeout(t);
  }, [query]);

  useEffect(() => {
    apiFetch<Genre[]>("/catalog/genres").then(setGenres).catch(() => {});
    if (user) {
      apiFetch<string[]>("/catalog/search/history").then(setHistory).catch(() => {});
    }
  }, [user]);

  useEffect(() => {
    async function runSearch() {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (debouncedQuery) params.set("q", debouncedQuery);
        if (genre) params.set("genre", genre);
        if (mediaType) params.set("media_type", mediaType);
        if (sort) params.set("sort", sort);
        const data = await apiFetch<MediaCardType[]>(`/catalog/search?${params.toString()}`);
        setResults(data);
      } catch {
        setResults([]);
      } finally {
        setLoading(false);
      }
    }
    runSearch();
  }, [debouncedQuery, genre, mediaType, sort]);

  return (
    <main className="max-w-[1440px] mx-auto px-4 md:px-10 pt-24 pb-16">
      <div className="flex flex-col md:flex-row gap-4 items-stretch md:items-center justify-between mb-6">
        <div className="relative flex-1 max-w-xl">
          <SearchIcon className="w-5 h-5 text-neutral-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search movies, series, actors, directors..."
            className="w-full pl-11 pr-4 py-2.5 rounded-lg bg-[#161616] border border-white/15 text-white text-sm focus:outline-none focus:border-[#E50914]"
          />
          {query.trim().length >= 2 && results.length > 0 && (
            <div className="absolute left-0 right-0 mt-1 rounded-lg bg-[#181818] border border-white/15 shadow-2xl z-30 max-h-60 overflow-y-auto">
              {results.slice(0, 5).map((s) => (
                <button
                  key={`sug-${s.media_type}-${s.id}`}
                  onClick={() => setQuery(s.title)}
                  className="w-full px-4 py-2 text-left text-sm text-neutral-200 hover:bg-white/10 flex items-center justify-between"
                >
                  <span className="truncate">{s.title}</span>
                  <span className="text-xs text-neutral-400 uppercase">{s.media_type}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-wrap gap-2.5">
          <select
            value={mediaType}
            onChange={(e) => setMediaType(e.target.value)}
            className="px-3 py-2 rounded-lg bg-[#161616] border border-white/15 text-sm text-white"
          >
            <option value="">All Formats</option>
            <option value="movie">Movies</option>
            <option value="tv">TV Shows</option>
          </select>

          <select
            value={genre}
            onChange={(e) => setGenre(e.target.value)}
            className="px-3 py-2 rounded-lg bg-[#161616] border border-white/15 text-sm text-white"
          >
            <option value="">All Genres</option>
            {genres.map((g) => (
              <option key={g.id} value={g.name}>
                {g.name}
              </option>
            ))}
          </select>

          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="px-3 py-2 rounded-lg bg-[#161616] border border-white/15 text-sm text-white"
          >
            <option value="popularity">Most Popular</option>
            <option value="rating">Highest Rated</option>
            <option value="year">Newest</option>
          </select>
        </div>
      </div>

      {history.length > 0 && !query && (
        <div className="flex flex-wrap items-center gap-2 mb-6">
          <span className="text-xs text-neutral-400 flex items-center gap-1">
            <History className="w-3.5 h-3.5" /> Recent:
          </span>
          {history.map((term) => (
            <button
              key={term}
              onClick={() => setQuery(term)}
              className="px-3 py-1 rounded-full bg-white/10 hover:bg-white/20 text-xs text-neutral-200 transition"
            >
              {term}
            </button>
          ))}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 animate-pulse">
          {Array.from({ length: 10 }).map((_, i) => (
            <div key={i} className="aspect-[16/10] bg-neutral-800 rounded-md" />
          ))}
        </div>
      ) : results.length === 0 ? (
        <div className="py-20 text-center text-neutral-400">
          No titles matched your search. Try another keyword or clear filters.
        </div>
      ) : (
        <div className="flex flex-wrap gap-4">
          {results.map((item) => (
            <MediaCard key={`${item.media_type}:${item.id}`} item={item} />
          ))}
        </div>
      )}
    </main>
  );
}

export default function SearchPage() {
  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white">
      <Navbar />
      <Suspense fallback={<div className="pt-28 px-10 text-neutral-400">Loading search...</div>}>
        <SearchContent />
      </Suspense>
    </div>
  );
}
