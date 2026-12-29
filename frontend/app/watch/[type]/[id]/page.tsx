"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { VideoPlayer } from "@/components/VideoPlayer";
import { useAuth } from "@/hooks/useAuth";
import { apiFetch, ApiError } from "@/lib/api";
import type { PlaybackInfo } from "@/types";

export default function WatchPage() {
  const params = useParams<{ type: string; id: string }>();
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();

  const mediaType = params.type === "episode" ? "episode" : "movie";
  const contentId = Number(params.id);

  const [playback, setPlayback] = useState<PlaybackInfo | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace("/login");
    }
  }, [user, authLoading, router]);

  useEffect(() => {
    if (!user || !contentId) return;
    let mounted = true;
    async function load() {
      try {
        const data = await apiFetch<PlaybackInfo>(
          `/stream/play/${mediaType}/${contentId}`
        );
        if (mounted) setPlayback(data);
      } catch (err) {
        if (mounted) {
          setError(err instanceof ApiError ? err.message : "Failed to load stream");
        }
      }
    }
    load();
    return () => {
      mounted = false;
    };
  }, [user, mediaType, contentId]);

  if (error) {
    return (
      <div className="min-h-screen bg-black text-white flex flex-col items-center justify-center p-6 text-center">
        <p className="text-lg font-semibold mb-3">{error}</p>
        <button
          onClick={() => router.back()}
          className="px-5 py-2.5 rounded bg-[#E50914] text-white font-semibold"
        >
          Go Back
        </button>
      </div>
    );
  }

  if (!playback) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="w-12 h-12 border-4 border-[#E50914] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <VideoPlayer
      playback={playback}
      onBack={() => router.back()}
      onNextEpisode={(nextId) => router.push(`/watch/episode/${nextId}`)}
    />
  );
}
