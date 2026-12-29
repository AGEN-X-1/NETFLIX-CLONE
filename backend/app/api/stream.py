from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy.orm import Session, joinedload

from app.core.database import get_db
from app.core.security import sign_media_url
from app.middleware.auth import get_current_profile, get_current_user
from app.models.catalog import Episode, Movie, Season
from app.models.engagement import PlaybackProgress, WatchHistory
from app.models.user import Profile, User
from app.schemas.all import PlaybackInfoOut, PlaybackProgressIn, SubtitleOut

router = APIRouter(prefix="/stream", tags=["Streaming"])


@router.get("/play/{media_type}/{content_id}", response_model=PlaybackInfoOut)
def get_playback_info(
    media_type: str,
    content_id: int,
    current_user: User = Depends(get_current_user),
    profile: Profile = Depends(get_current_profile),
    db: Session = Depends(get_db),
):
    if media_type == "movie":
        movie = (
            db.query(Movie)
            .options(joinedload(Movie.subtitles))
            .filter(Movie.id == content_id)
            .first()
        )
        if not movie:
            raise HTTPException(status_code=404, detail="Movie not found")

        progress = (
            db.query(PlaybackProgress)
            .filter(PlaybackProgress.profile_id == profile.id, PlaybackProgress.movie_id == movie.id)
            .first()
        )
        signed_url = sign_media_url(movie.stream_url, current_user.id, expires_in_seconds=7200)
        return PlaybackInfoOut(
            media_type="movie",
            content_id=movie.id,
            title=movie.title,
            subtitle_text=f"{movie.release_year} • {movie.age_rating}",
            signed_stream_url=signed_url,
            poster_url=movie.poster_url,
            backdrop_url=movie.backdrop_url,
            duration_seconds=float(movie.runtime_minutes * 60),
            resume_position_seconds=progress.position_seconds if progress else 0.0,
            intro_start_seconds=movie.intro_start_seconds,
            intro_end_seconds=movie.intro_end_seconds,
            subtitles=[SubtitleOut.model_validate(s) for s in movie.subtitles],
        )

    elif media_type == "episode":
        ep = (
            db.query(Episode)
            .options(
                joinedload(Episode.subtitles),
                joinedload(Episode.season).joinedload(Season.tv_show),
            )
            .filter(Episode.id == content_id)
            .first()
        )
        if not ep:
            raise HTTPException(status_code=404, detail="Episode not found")

        next_ep = (
            db.query(Episode)
            .filter(
                Episode.season_id == ep.season_id,
                Episode.episode_number == ep.episode_number + 1,
            )
            .first()
        )
        progress = (
            db.query(PlaybackProgress)
            .filter(PlaybackProgress.profile_id == profile.id, PlaybackProgress.episode_id == ep.id)
            .first()
        )
        show_title = ep.season.tv_show.title if ep.season and ep.season.tv_show else "Series"
        signed_url = sign_media_url(ep.stream_url, current_user.id, expires_in_seconds=7200)
        return PlaybackInfoOut(
            media_type="episode",
            content_id=ep.id,
            title=f"{show_title} — S{ep.season.season_number}:E{ep.episode_number} {ep.title}",
            subtitle_text=ep.description,
            signed_stream_url=signed_url,
            poster_url=ep.thumbnail_url,
            backdrop_url=ep.thumbnail_url,
            duration_seconds=float(ep.runtime_minutes * 60),
            resume_position_seconds=progress.position_seconds if progress else 0.0,
            intro_start_seconds=ep.intro_start_seconds,
            intro_end_seconds=ep.intro_end_seconds,
            subtitles=[SubtitleOut.model_validate(s) for s in ep.subtitles],
            next_episode_id=next_ep.id if next_ep else None,
            next_episode_title=next_ep.title if next_ep else None,
        )

    raise HTTPException(status_code=400, detail="media_type must be 'movie' or 'episode'")


@router.post("/progress")
def sync_playback_progress(
    payload: PlaybackProgressIn,
    profile: Profile = Depends(get_current_profile),
    db: Session = Depends(get_db),
):
    percent = min(100.0, max(0.0, (payload.position_seconds / payload.duration_seconds) * 100.0))
    now = datetime.now(timezone.utc)

    if payload.media_type == "movie":
        progress = (
            db.query(PlaybackProgress)
            .filter(
                PlaybackProgress.profile_id == profile.id,
                PlaybackProgress.movie_id == payload.content_id,
            )
            .first()
        )
        if not progress:
            progress = PlaybackProgress(
                profile_id=profile.id,
                movie_id=payload.content_id,
                position_seconds=payload.position_seconds,
                duration_seconds=payload.duration_seconds,
                progress_percent=percent,
            )
            db.add(progress)
        else:
            progress.position_seconds = payload.position_seconds
            progress.duration_seconds = payload.duration_seconds
            progress.progress_percent = percent
            progress.updated_at = now

        history = (
            db.query(WatchHistory)
            .filter(
                WatchHistory.profile_id == profile.id,
                WatchHistory.movie_id == payload.content_id,
            )
            .first()
        )
        if not history:
            db.add(
                WatchHistory(
                    profile_id=profile.id,
                    movie_id=payload.content_id,
                    completed=percent >= 90.0,
                )
            )
        else:
            history.watched_at = now
            if percent >= 90.0:
                history.completed = True

    else:
        progress = (
            db.query(PlaybackProgress)
            .filter(
                PlaybackProgress.profile_id == profile.id,
                PlaybackProgress.episode_id == payload.content_id,
            )
            .first()
        )
        if not progress:
            progress = PlaybackProgress(
                profile_id=profile.id,
                episode_id=payload.content_id,
                position_seconds=payload.position_seconds,
                duration_seconds=payload.duration_seconds,
                progress_percent=percent,
            )
            db.add(progress)
        else:
            progress.position_seconds = payload.position_seconds
            progress.duration_seconds = payload.duration_seconds
            progress.progress_percent = percent
            progress.updated_at = now

        history = (
            db.query(WatchHistory)
            .filter(
                WatchHistory.profile_id == profile.id,
                WatchHistory.episode_id == payload.content_id,
            )
            .first()
        )
        if not history:
            db.add(
                WatchHistory(
                    profile_id=profile.id,
                    episode_id=payload.content_id,
                    completed=percent >= 90.0,
                )
            )
        else:
            history.watched_at = now
            if percent >= 90.0:
                history.completed = True

    db.commit()
    return {"status": "synced", "progress_percent": round(percent, 1)}


@router.delete("/progress/{media_type}/{content_id}")
def remove_continue_watching(
    media_type: str,
    content_id: int,
    profile: Profile = Depends(get_current_profile),
    db: Session = Depends(get_db),
):
    q = db.query(PlaybackProgress).filter(PlaybackProgress.profile_id == profile.id)
    if media_type == "movie":
        q = q.filter(PlaybackProgress.movie_id == content_id)
    elif media_type == "episode":
        q = q.filter(PlaybackProgress.episode_id == content_id)
    else:
        raise HTTPException(status_code=400, detail="Invalid media_type")
    q.delete()
    db.commit()
    return {"status": "removed"}


@router.get("/subtitles/{filename}")
def get_sample_vtt(filename: str):
    if filename == "sample-hi.vtt":
        vtt = (
            "WEBVTT\n\n"
            "00:00:01.000 --> 00:00:05.000\n"
            "स्ट्रीमफ्लिक्स में आपका स्वागत है।\n\n"
            "00:00:06.000 --> 00:00:12.000\n"
            "अडैप्टिव HLS स्ट्रीमिंग और सबटाइटल सक्रिय हैं।\n"
        )
    else:
        vtt = (
            "WEBVTT\n\n"
            "00:00:01.000 --> 00:00:05.000\n"
            "Welcome to StreamFlix Originals.\n\n"
            "00:00:06.000 --> 00:00:12.000\n"
            "Adaptive HLS streaming and WebVTT subtitles are active.\n"
        )
    return Response(content=vtt, media_type="text/vtt")
