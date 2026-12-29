"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Check, Play, Plus, Star } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { ContentRow } from "@/components/ContentRow";
import { useAuth } from "@/hooks/useAuth";
import { apiFetch } from "@/lib/api";
import type { MovieDetail, TVShowDetail } from "@/types";

export default function TitleDetailPage() {
  const params = useParams<{ type: string; id: string }>();
  const router = useRouter();
  const { user, activeProfile } = useAuth();

  const mediaType = params.type === "tv" ? "tv" : "movie";
  const contentId = Number(params.id);

  const [movie, setMovie] = useState<MovieDetail | null>(null);
  const [show, setShow] = useState<TVShowDetail | null>(null);
  const [inList, setInList] = useState(false);
  const [userRating, setUserRating] = useState<number>(0);
  const [reviews, setReviews] = useState<
    { id: number; author: string; title: string; body: string; rating: number; created_at: string }[]
  >([]);
  const [reviewTitle, setReviewTitle] = useState("");
  const [reviewBody, setReviewBody] = useState("");
  const [reviewRating, setReviewRating] = useState(5);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        if (mediaType === "movie") {
          const data = await apiFetch<MovieDetail>(`/catalog/movies/${contentId}`);
          setMovie(data);
          setInList(data.in_watchlist);
          setUserRating(data.user_rating || 0);
        } else {
          const data = await apiFetch<TVShowDetail>(`/catalog/shows/${contentId}`);
          setShow(data);
          setInList(data.in_watchlist);
          setUserRating(data.user_rating || 0);
        }
        const revs = await apiFetch<
          { id: number; author: string; title: string; body: string; rating: number; created_at: string }[]
        >(`/watchlist/reviews/${mediaType}/${contentId}`);
        setReviews(revs);
      } catch {
        // handled
      } finally {
        setLoading(false);
      }
    }
    if (contentId) load();
  }, [mediaType, contentId, activeProfile]);

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      router.push("/login");
      return;
    }
    await apiFetch("/watchlist/review", {
      method: "POST",
      body: JSON.stringify({
        media_type: mediaType,
        content_id: contentId,
        title: reviewTitle,
        body: reviewBody,
        rating: reviewRating,
      }),
    });
    setReviewTitle("");
    setReviewBody("");
    const revs = await apiFetch<
      { id: number; author: string; title: string; body: string; rating: number; created_at: string }[]
    >(`/watchlist/reviews/${mediaType}/${contentId}`);
    setReviews(revs);
  };

  const item = mediaType === "movie" ? movie : show;

  const toggleWatchlist = async () => {
    if (!user) {
      router.push("/login");
      return;
    }
    if (inList) {
      await apiFetch(`/watchlist/${mediaType}/${contentId}`, { method: "DELETE" });
      setInList(false);
    } else {
      await apiFetch("/watchlist", {
        method: "POST",
        body: JSON.stringify({ media_type: mediaType, content_id: contentId }),
      });
      setInList(true);
    }
  };

  const handleRate = async (score: number) => {
    if (!user) {
      router.push("/login");
      return;
    }
    await apiFetch("/watchlist/rate", {
      method: "POST",
      body: JSON.stringify({ media_type: mediaType, content_id: contentId, score }),
    });
    setUserRating(score);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0a0a0a] text-white">
        <Navbar />
        <div className="pt-28 max-w-6xl mx-auto px-4 animate-pulse space-y-6">
          <div className="h-80 bg-neutral-800 rounded-xl" />
          <div className="h-8 w-1/3 bg-neutral-800 rounded" />
          <div className="h-24 bg-neutral-800 rounded" />
        </div>
      </div>
    );
  }

  if (!item) {
    return (
      <div className="min-h-screen bg-[#0a0a0a] text-white flex flex-col">
        <Navbar />
        <div className="flex-1 flex flex-col items-center justify-center">
          <p className="text-xl font-semibold mb-4">Title not found</p>
          <Link href="/browse" className="px-4 py-2 rounded bg-[#E50914] text-sm font-semibold">
            Back to Home
          </Link>
        </div>
      </div>
    );
  }

  const firstEpisodeId = show?.seasons?.[0]?.episodes?.[0]?.id;
  const playHref =
    mediaType === "movie"
      ? `/watch/movie/${item.id}`
      : firstEpisodeId
      ? `/watch/episode/${firstEpisodeId}`
      : "#";

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white pb-16">
      <Navbar />

      {/* Backdrop Banner */}
      <section className="relative min-h-[68vh] flex items-end pb-12 pt-24 overflow-hidden">
        <img
          src={item.backdrop_url}
          alt={item.title}
          className="absolute inset-0 w-full h-full object-cover opacity-60"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0a0a0a] via-[#0a0a0a]/65 to-black/30" />

        <div className="relative z-10 max-w-[1440px] mx-auto px-4 md:px-10 w-full">
          <button
            onClick={() => router.back()}
            className="inline-flex items-center gap-1.5 text-sm text-neutral-300 hover:text-white mb-6"
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </button>

          <div className="flex flex-col md:flex-row gap-8 items-start">
            <img
              src={item.poster_url}
              alt={item.title}
              className="hidden md:block w-48 aspect-[2/3] object-cover rounded-lg border border-white/15 shadow-2xl"
            />

            <div className="flex-1 max-w-3xl space-y-4">
              <div className="flex flex-wrap items-center gap-2.5 text-xs text-neutral-300">
                <span className="px-2 py-0.5 rounded bg-[#E50914] text-white font-bold uppercase">
                  {mediaType === "tv" ? "Series" : "Movie"}
                </span>
                <span>{item.release_year}</span>
                <span className="px-1.5 py-0.5 border border-white/25 rounded">
                  {item.age_rating}
                </span>
                {movie && <span>{movie.runtime_minutes} min</span>}
                <span className="flex items-center gap-1 text-amber-400 font-semibold">
                  <Star className="w-3.5 h-3.5 fill-amber-400" />
                  {item.rating.toFixed(1)}
                </span>
              </div>

              <h1 className="text-3xl sm:text-5xl font-black tracking-tight">{item.title}</h1>

              <p className="text-neutral-200 text-sm sm:text-base leading-relaxed">
                {item.description}
              </p>

              <div className="flex flex-wrap gap-2">
                {item.genres.map((g) => (
                  <span
                    key={g.id}
                    className="px-3 py-1 rounded-full bg-white/10 text-xs text-neutral-200"
                  >
                    {g.name}
                  </span>
                ))}
              </div>

              <div className="text-xs sm:text-sm text-neutral-400 space-y-1 pt-1">
                {item.cast_list.length > 0 && (
                  <p>
                    <span className="text-neutral-200 font-medium">Cast:</span>{" "}
                    {item.cast_list.join(", ")}
                  </p>
                )}
                {item.director && (
                  <p>
                    <span className="text-neutral-200 font-medium">Director:</span>{" "}
                    {item.director}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-3">
                <Link
                  href={playHref}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded bg-white hover:bg-neutral-200 text-black font-bold text-sm transition"
                >
                  <Play className="w-4 h-4 fill-black" />
                  {mediaType === "tv" ? "Play S1:E1" : "Play Movie"}
                </Link>

                <button
                  onClick={toggleWatchlist}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded bg-white/15 hover:bg-white/25 text-white font-semibold text-sm transition"
                >
                  {inList ? (
                    <>
                      <Check className="w-4 h-4 text-emerald-400" />
                      In My List
                    </>
                  ) : (
                    <>
                      <Plus className="w-4 h-4" />
                      Add to My List
                    </>
                  )}
                </button>

                <div className="flex items-center gap-1 bg-white/10 px-3 py-2 rounded">
                  <span className="text-xs text-neutral-300 mr-1">Rate:</span>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      onClick={() => handleRate(star)}
                      aria-label={`Rate ${star} stars`}
                      className="p-0.5"
                    >
                      <Star
                        className={`w-4 h-4 ${
                          star <= userRating
                            ? "text-amber-400 fill-amber-400"
                            : "text-neutral-500 hover:text-amber-300"
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Seasons & Episodes for TV Shows */}
      {show && show.seasons.length > 0 && (
        <section className="max-w-[1440px] mx-auto px-4 md:px-10 py-8 space-y-6">
          <h2 className="text-xl font-bold">Episodes</h2>
          {show.seasons.map((season) => (
            <div key={season.id} className="space-y-3">
              <h3 className="text-sm font-semibold text-neutral-400 uppercase tracking-wider">
                {season.title}
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {season.episodes.map((ep) => (
                  <Link
                    key={ep.id}
                    href={`/watch/episode/${ep.id}`}
                    className="group rounded-lg bg-[#141414] border border-white/10 hover:border-white/30 overflow-hidden transition flex flex-col"
                  >
                    <div className="relative aspect-video bg-neutral-900">
                      <img
                        src={ep.thumbnail_url}
                        alt={ep.title}
                        className="w-full h-full object-cover opacity-80 group-hover:opacity-100 transition"
                      />
                      <div className="absolute inset-0 flex items-center justify-center">
                        <div className="p-3 rounded-full bg-black/70 text-white group-hover:bg-[#E50914] transition">
                          <Play className="w-5 h-5 fill-white" />
                        </div>
                      </div>
                      <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded bg-black/80 text-xs">
                        {ep.runtime_minutes}m
                      </span>
                    </div>
                    <div className="p-4">
                      <h4 className="font-semibold text-sm text-white">
                        {ep.episode_number}. {ep.title}
                      </h4>
                      <p className="text-xs text-neutral-400 mt-1 line-clamp-2">
                        {ep.description}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </section>
      )}

      {/* Similar Titles */}
      {item.similar.length > 0 && (
        <div className="pt-4">
          <ContentRow title="More Like This" items={item.similar} />
        </div>
      )}

      {/* Reviews */}
      <section className="max-w-[1440px] mx-auto px-4 md:px-10 pt-10 space-y-6">
        <h2 className="text-xl font-bold">Viewer Reviews</h2>
        {user && (
          <form
            onSubmit={handleReviewSubmit}
            className="rounded-xl bg-[#141414] border border-white/10 p-5 space-y-3 max-w-2xl"
          >
            <div className="flex gap-3">
              <input
                required
                minLength={2}
                placeholder="Review headline"
                value={reviewTitle}
                onChange={(e) => setReviewTitle(e.target.value)}
                className="flex-1 px-3 py-2 rounded bg-[#1f1f1f] border border-white/15 text-sm"
              />
              <select
                value={reviewRating}
                onChange={(e) => setReviewRating(Number(e.target.value))}
                className="px-3 py-2 rounded bg-[#1f1f1f] border border-white/15 text-sm"
              >
                {[5, 4, 3, 2, 1].map((n) => (
                  <option key={n} value={n}>
                    {n} Stars
                  </option>
                ))}
              </select>
            </div>
            <textarea
              required
              minLength={5}
              rows={2}
              placeholder="Share your thoughts on this title..."
              value={reviewBody}
              onChange={(e) => setReviewBody(e.target.value)}
              className="w-full px-3 py-2 rounded bg-[#1f1f1f] border border-white/15 text-sm"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded bg-[#E50914] hover:bg-[#f40612] text-xs font-semibold"
            >
              Post Review
            </button>
          </form>
        )}

        {reviews.length === 0 ? (
          <p className="text-sm text-neutral-400">No reviews yet. Be the first to review!</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {reviews.map((r) => (
              <div
                key={r.id}
                className="rounded-lg bg-[#141414] border border-white/10 p-4 space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-sm">{r.title}</span>
                  <span className="text-xs text-amber-400">★ {r.rating}/5</span>
                </div>
                <p className="text-xs text-neutral-300">{r.body}</p>
                <p className="text-[11px] text-neutral-500">
                  By {r.author} • {new Date(r.created_at).toLocaleDateString()}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
