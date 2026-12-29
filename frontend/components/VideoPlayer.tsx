"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Hls from "hls.js";
import {
  ArrowLeft,
  Captions,
  FastForward,
  Maximize,
  Minimize,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Settings,
  SkipForward,
  Volume2,
  VolumeX,
} from "lucide-react";
import { apiFetch, BACKEND_BASE } from "@/lib/api";
import type { PlaybackInfo } from "@/types";

interface VideoPlayerProps {
  playback: PlaybackInfo;
  onBack: () => void;
  onNextEpisode?: (episodeId: number) => void;
}

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return "0:00";
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = Math.floor(sec % 60);
  if (h > 0) {
    return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function VideoPlayer({ playback, onBack, onNextEpisode }: VideoPlayerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const hlsRef = useRef<Hls | null>(null);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [playing, setPlaying] = useState(false);
  const [buffering, setBuffering] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(playback.duration_seconds || 0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [levels, setLevels] = useState<{ index: number; label: string }[]>([]);
  const [currentLevel, setCurrentLevel] = useState(-1); // -1 = Auto
  const [audioTracks, setAudioTracks] = useState<{ index: number; label: string }[]>([]);
  const [currentAudio, setCurrentAudio] = useState(0);
  const [activeSubtitle, setActiveSubtitle] = useState<string>(
    playback.subtitles.find((s) => s.is_default)?.language_code || "off"
  );
  const [settingsOpen, setSettingsOpen] = useState(false);

  const syncProgress = useCallback(
    async (pos: number, dur: number) => {
      if (!dur || dur <= 0 || pos <= 0) return;
      try {
        await apiFetch("/stream/progress", {
          method: "POST",
          body: JSON.stringify({
            media_type: playback.media_type,
            content_id: playback.content_id,
            position_seconds: pos,
            duration_seconds: dur,
          }),
        });
      } catch {
        // non-blocking telemetry
      }
    },
    [playback.content_id, playback.media_type]
  );

  // Initialize HLS / native playback
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    setError(null);
    setBuffering(true);

    // Strip query params if external CDN rejects unknown query params, or pass full signed URL
    const streamUrl = playback.signed_stream_url;

    const applyResumeAndPlay = () => {
      if (
        playback.resume_position_seconds > 5 &&
        playback.resume_position_seconds < (video.duration || playback.duration_seconds) - 10
      ) {
        video.currentTime = playback.resume_position_seconds;
      }
      video.play().catch(() => {
        setPlaying(false);
      });
    };

    if (Hls.isSupported()) {
      const hls = new Hls({
        enableWorker: true,
        lowLatencyMode: false,
      });
      hlsRef.current = hls;
      hls.loadSource(streamUrl);
      hls.attachMedia(video);

      hls.on(Hls.Events.MANIFEST_PARSED, (_event, data) => {
        const parsedLevels = data.levels.map((lvl, idx) => ({
          index: idx,
          label: lvl.height ? `${lvl.height}p` : `Level ${idx + 1}`,
        }));
        setLevels(parsedLevels);
        const parsedAudio = (hls.audioTracks || []).map((trk, idx) => ({
          index: idx,
          label: trk.name || trk.lang || `Audio ${idx + 1}`,
        }));
        setAudioTracks(parsedAudio);
        setBuffering(false);
        applyResumeAndPlay();
      });

      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (data.fatal) {
          if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
            hls.startLoad();
          } else if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
            hls.recoverMediaError();
          } else {
            setError("Unable to load video stream. Please try again.");
            setBuffering(false);
          }
        }
      });

      return () => {
        hls.destroy();
        hlsRef.current = null;
      };
    } else if (video.canPlayType("application/vnd.apple.mpegurl")) {
      video.src = streamUrl;
      const onLoaded = () => {
        setBuffering(false);
        applyResumeAndPlay();
      };
      video.addEventListener("loadedmetadata", onLoaded);
      return () => video.removeEventListener("loadedmetadata", onLoaded);
    } else {
      setError("Your browser does not support HLS video playback.");
      setBuffering(false);
    }
  }, [playback]);

  // Sync subtitle tracks on the <video> element
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const tracks = video.textTracks;
    for (let i = 0; i < tracks.length; i++) {
      tracks[i].mode = tracks[i].language === activeSubtitle ? "showing" : "hidden";
    }
  }, [activeSubtitle]);

  // Periodic progress sync every 5 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      const video = videoRef.current;
      if (video && !video.paused && video.duration > 0) {
        syncProgress(video.currentTime, video.duration);
      }
    }, 5000);

    return () => {
      clearInterval(interval);
      const video = videoRef.current;
      if (video && video.currentTime > 0 && video.duration > 0) {
        syncProgress(video.currentTime, video.duration);
      }
    };
  }, [syncProgress]);

  const resetHideTimer = useCallback(() => {
    setShowControls(true);
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    hideTimerRef.current = setTimeout(() => {
      if (videoRef.current && !videoRef.current.paused) {
        setShowControls(false);
      }
    }, 3000);
  }, []);

  const togglePlay = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      video.play().catch(() => {});
    } else {
      video.pause();
      if (video.duration > 0) syncProgress(video.currentTime, video.duration);
    }
  };

  const seekBy = (delta: number) => {
    const video = videoRef.current;
    if (!video) return;
    video.currentTime = Math.max(0, Math.min(video.duration || 0, video.currentTime + delta));
    resetHideTimer();
  };

  const handleQualityChange = (levelIdx: number) => {
    setCurrentLevel(levelIdx);
    if (hlsRef.current) {
      hlsRef.current.currentLevel = levelIdx;
    }
  };

  const toggleFullscreen = async () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      await containerRef.current.requestFullscreen();
      setIsFullscreen(true);
    } else {
      await document.exitFullscreen();
      setIsFullscreen(false);
    }
  };

  const showSkipIntro =
    currentTime >= playback.intro_start_seconds &&
    currentTime <= playback.intro_end_seconds &&
    playback.intro_end_seconds > playback.intro_start_seconds;

  return (
    <div
      ref={containerRef}
      onMouseMove={resetHideTimer}
      className="relative w-full h-screen bg-black select-none overflow-hidden flex items-center justify-center"
    >
      <video
        ref={videoRef}
        className="w-full h-full object-contain"
        playsInline
        crossOrigin="anonymous"
        poster={playback.backdrop_url}
        onClick={togglePlay}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onWaiting={() => setBuffering(true)}
        onPlaying={() => setBuffering(false)}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onDurationChange={(e) => setDuration(e.currentTarget.duration || playback.duration_seconds)}
      >
        {playback.subtitles.map((sub) => (
          <track
            key={sub.id}
            kind="subtitles"
            src={sub.vtt_url.startsWith("http") ? sub.vtt_url : `${BACKEND_BASE}${sub.vtt_url}`}
            srcLang={sub.language_code}
            label={sub.language_label}
            default={sub.is_default}
          />
        ))}
      </video>

      {buffering && !error && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="w-14 h-14 border-4 border-[#E50914] border-t-transparent rounded-full animate-spin" />
        </div>
      )}

      {error && (
        <div className="absolute inset-0 bg-black/85 flex flex-col items-center justify-center p-6 text-center z-30">
          <p className="text-lg font-semibold text-white mb-2">{error}</p>
          <button
            onClick={() => window.location.reload()}
            className="px-5 py-2.5 rounded bg-[#E50914] hover:bg-[#f40612] text-white font-semibold"
          >
            Retry Playback
          </button>
        </div>
      )}

      {/* Top Bar */}
      <div
        className={`absolute top-0 left-0 right-0 p-5 bg-gradient-to-b from-black/85 to-transparent flex items-center justify-between transition-opacity duration-300 z-20 ${
          showControls ? "opacity-100" : "opacity-0 pointer-events-none"
        }`}
      >
        <button
          onClick={onBack}
          className="flex items-center gap-2 text-white hover:text-neutral-300 transition"
        >
          <ArrowLeft className="w-6 h-6" />
          <span className="font-semibold text-base md:text-lg">{playback.title}</span>
        </button>
      </div>

      {/* Skip Intro Button */}
      {showSkipIntro && (
        <button
          onClick={() => {
            if (videoRef.current) videoRef.current.currentTime = playback.intro_end_seconds + 1;
          }}
          className="absolute bottom-28 right-8 z-30 flex items-center gap-2 px-5 py-2.5 rounded bg-white/95 hover:bg-white text-black font-semibold text-sm shadow-xl transition"
        >
          <SkipForward className="w-4 h-4" />
          Skip Intro
        </button>
      )}

      {/* Bottom Controls */}
      <div
        className={`absolute bottom-0 left-0 right-0 px-5 pb-5 pt-16 bg-gradient-to-t from-black/95 via-black/60 to-transparent transition-opacity duration-300 z-20 ${
          showControls ? "opacity-100" : "opacity-0 pointer-events-none"
        }`}
      >
        {/* Scrubber */}
        <div className="flex items-center gap-3 mb-3">
          <input
            type="range"
            min={0}
            max={duration || 100}
            step={0.5}
            value={currentTime}
            onChange={(e) => {
              const val = Number(e.target.value);
              if (videoRef.current) videoRef.current.currentTime = val;
              setCurrentTime(val);
            }}
            className="w-full accent-[#E50914] cursor-pointer h-1.5"
          />
          <span className="text-xs text-neutral-300 font-mono whitespace-nowrap">
            {formatTime(currentTime)} / {formatTime(duration)}
          </span>
        </div>

        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 md:gap-5">
            <button
              onClick={togglePlay}
              aria-label={playing ? "Pause" : "Play"}
              className="p-2 rounded-full hover:bg-white/15 text-white transition"
            >
              {playing ? <Pause className="w-6 h-6" /> : <Play className="w-6 h-6 fill-white" />}
            </button>

            <button
              onClick={() => seekBy(-10)}
              aria-label="Rewind 10 seconds"
              className="p-2 rounded-full hover:bg-white/15 text-white transition"
            >
              <RotateCcw className="w-5 h-5" />
            </button>

            <button
              onClick={() => seekBy(10)}
              aria-label="Forward 10 seconds"
              className="p-2 rounded-full hover:bg-white/15 text-white transition"
            >
              <RotateCw className="w-5 h-5" />
            </button>

            <div className="hidden sm:flex items-center gap-2">
              <button
                onClick={() => {
                  const next = !muted;
                  setMuted(next);
                  if (videoRef.current) videoRef.current.muted = next;
                }}
                className="p-2 rounded-full hover:bg-white/15 text-white"
              >
                {muted || volume === 0 ? (
                  <VolumeX className="w-5 h-5" />
                ) : (
                  <Volume2 className="w-5 h-5" />
                )}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={muted ? 0 : volume}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setVolume(v);
                  setMuted(v === 0);
                  if (videoRef.current) {
                    videoRef.current.volume = v;
                    videoRef.current.muted = v === 0;
                  }
                }}
                className="w-20 accent-[#E50914] cursor-pointer h-1"
              />
            </div>
          </div>

          <div className="flex items-center gap-3">
            {playback.next_episode_id && onNextEpisode && (
              <button
                onClick={() => onNextEpisode(playback.next_episode_id!)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-white/15 hover:bg-white/25 text-white text-xs font-semibold transition"
              >
                <FastForward className="w-4 h-4" />
                Next Episode
              </button>
            )}

            {/* Subtitles */}
            {playback.subtitles.length > 0 && (
              <div className="flex items-center gap-1">
                <Captions className="w-4 h-4 text-neutral-300 hidden sm:block" />
                <select
                  value={activeSubtitle}
                  onChange={(e) => setActiveSubtitle(e.target.value)}
                  className="bg-black/80 border border-white/20 rounded px-2 py-1 text-xs text-white"
                >
                  <option value="off">Subtitles: Off</option>
                  {playback.subtitles.map((s) => (
                    <option key={s.id} value={s.language_code}>
                      {s.language_label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Settings (Speed & Quality) */}
            <div className="relative">
              <button
                onClick={() => setSettingsOpen((o) => !o)}
                aria-label="Playback settings"
                className="p-2 rounded-full hover:bg-white/15 text-white"
              >
                <Settings className="w-5 h-5" />
              </button>
              {settingsOpen && (
                <div className="absolute right-0 bottom-12 w-56 rounded-lg bg-[#141414] border border-white/15 p-3 shadow-2xl space-y-3 z-40">
                  <div>
                    <label className="block text-[11px] uppercase tracking-wider text-neutral-400 mb-1">
                      Speed
                    </label>
                    <div className="grid grid-cols-5 gap-1">
                      {[0.5, 1, 1.25, 1.5, 2].map((rate) => (
                        <button
                          key={rate}
                          onClick={() => {
                            setPlaybackRate(rate);
                            if (videoRef.current) videoRef.current.playbackRate = rate;
                          }}
                          className={`py-1 rounded text-xs font-medium ${
                            playbackRate === rate
                              ? "bg-[#E50914] text-white"
                              : "bg-white/10 text-neutral-300 hover:bg-white/20"
                          }`}
                        >
                          {rate}x
                        </button>
                      ))}
                    </div>
                  </div>

                  {levels.length > 0 && (
                    <div>
                      <label className="block text-[11px] uppercase tracking-wider text-neutral-400 mb-1">
                        Quality
                      </label>
                      <select
                        value={currentLevel}
                        onChange={(e) => handleQualityChange(Number(e.target.value))}
                        className="w-full bg-black border border-white/20 rounded px-2 py-1.5 text-xs text-white"
                      >
                        <option value={-1}>Auto (Adaptive)</option>
                        {levels.map((l) => (
                          <option key={l.index} value={l.index}>
                            {l.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {audioTracks.length > 0 && (
                    <div>
                      <label className="block text-[11px] uppercase tracking-wider text-neutral-400 mb-1">
                        Audio Track
                      </label>
                      <select
                        value={currentAudio}
                        onChange={(e) => {
                          const idx = Number(e.target.value);
                          setCurrentAudio(idx);
                          if (hlsRef.current) hlsRef.current.audioTrack = idx;
                        }}
                        className="w-full bg-black border border-white/20 rounded px-2 py-1.5 text-xs text-white"
                      >
                        {audioTracks.map((a) => (
                          <option key={a.index} value={a.index}>
                            {a.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              )}
            </div>

            <button
              onClick={toggleFullscreen}
              aria-label="Toggle Fullscreen"
              className="p-2 rounded-full hover:bg-white/15 text-white"
            >
              {isFullscreen ? (
                <Minimize className="w-5 h-5" />
              ) : (
                <Maximize className="w-5 h-5" />
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
