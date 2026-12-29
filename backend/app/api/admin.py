import os
import re
import secrets
from typing import List
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload

from app.core.config import get_settings
from app.core.database import get_db
from app.core.redis_client import cache
from app.middleware.auth import require_admin
from app.models.billing import Payment, Subscription
from app.models.catalog import Genre, Movie, MovieGenre, Subtitle, TVShow
from app.models.user import User
from app.schemas.all import (
    AdminGenreCreate,
    AdminMovieCreate,
    AdminMovieUpdate,
    AdminSubtitleCreate,
    GenreOut,
    MediaCardOut,
    PaymentOut,
    UserOut,
)
from app.api.catalog import _movie_to_card

router = APIRouter(prefix="/admin", tags=["Admin Dashboard"])
settings = get_settings()


def _slugify(value: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", value.lower()).strip("-")
    return f"{slug}-{secrets.token_hex(2)}"


@router.get("/analytics")
def get_analytics(
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    total_users = db.query(User).count()
    active_subscriptions = db.query(Subscription).filter(Subscription.status == "active").count()
    total_revenue = (
        db.query(func.coalesce(func.sum(Payment.amount_inr), 0))
        .filter(Payment.status == "captured")
        .scalar()
    )
    total_movies = db.query(Movie).count()
    total_shows = db.query(TVShow).count()
    return {
        "total_users": total_users,
        "active_subscriptions": active_subscriptions,
        "total_revenue_inr": int(total_revenue or 0),
        "total_movies": total_movies,
        "total_shows": total_shows,
    }


@router.get("/movies", response_model=List[MediaCardOut])
def admin_list_movies(
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    movies = (
        db.query(Movie)
        .options(joinedload(Movie.genre_links).joinedload(MovieGenre.genre))
        .order_by(Movie.id.desc())
        .all()
    )
    return [_movie_to_card(m) for m in movies]


@router.post("/movies", response_model=MediaCardOut, status_code=status.HTTP_201_CREATED)
def admin_create_movie(
    payload: AdminMovieCreate,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    movie = Movie(
        title=payload.title.strip(),
        slug=_slugify(payload.title),
        description=payload.description.strip(),
        release_year=payload.release_year,
        runtime_minutes=payload.runtime_minutes,
        age_rating=payload.age_rating,
        rating=payload.rating,
        is_featured=payload.is_featured,
        is_trending=payload.is_trending,
        poster_url=payload.poster_url,
        backdrop_url=payload.backdrop_url,
        trailer_url=payload.trailer_url,
        stream_url=payload.stream_url,
        cast_list=payload.cast_list,
        director=payload.director,
        intro_start_seconds=payload.intro_start_seconds,
        intro_end_seconds=payload.intro_end_seconds,
    )
    db.add(movie)
    db.flush()
    for gid in payload.genre_ids:
        db.add(MovieGenre(movie_id=movie.id, genre_id=gid))
    db.commit()
    cache.delete("catalog:landing")
    movie = (
        db.query(Movie)
        .options(joinedload(Movie.genre_links).joinedload(MovieGenre.genre))
        .filter(Movie.id == movie.id)
        .first()
    )
    return _movie_to_card(movie)


@router.patch("/movies/{movie_id}", response_model=MediaCardOut)
def admin_update_movie(
    movie_id: int,
    payload: AdminMovieUpdate,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    movie = db.query(Movie).filter(Movie.id == movie_id).first()
    if not movie:
        raise HTTPException(status_code=404, detail="Movie not found")

    update_data = payload.model_dump(exclude_unset=True)
    genre_ids = update_data.pop("genre_ids", None)
    for key, val in update_data.items():
        setattr(movie, key, val)

    if genre_ids is not None:
        db.query(MovieGenre).filter(MovieGenre.movie_id == movie.id).delete()
        for gid in genre_ids:
            db.add(MovieGenre(movie_id=movie.id, genre_id=gid))

    db.commit()
    cache.delete("catalog:landing")
    movie = (
        db.query(Movie)
        .options(joinedload(Movie.genre_links).joinedload(MovieGenre.genre))
        .filter(Movie.id == movie.id)
        .first()
    )
    return _movie_to_card(movie)


@router.delete("/movies/{movie_id}", status_code=status.HTTP_204_NO_CONTENT)
def admin_delete_movie(
    movie_id: int,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    movie = db.query(Movie).filter(Movie.id == movie_id).first()
    if not movie:
        raise HTTPException(status_code=404, detail="Movie not found")
    db.delete(movie)
    db.commit()
    cache.delete("catalog:landing")


@router.post("/genres", response_model=GenreOut, status_code=status.HTTP_201_CREATED)
def admin_create_genre(
    payload: AdminGenreCreate,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    slug = re.sub(r"[^a-z0-9]+", "-", payload.name.lower()).strip("-")
    existing = db.query(Genre).filter(Genre.slug == slug).first()
    if existing:
        raise HTTPException(status_code=400, detail="Genre already exists")
    genre = Genre(name=payload.name.strip(), slug=slug)
    db.add(genre)
    db.commit()
    db.refresh(genre)
    return genre


@router.post("/subtitles", status_code=status.HTTP_201_CREATED)
def admin_add_subtitle(
    payload: AdminSubtitleCreate,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    if not payload.movie_id and not payload.episode_id:
        raise HTTPException(status_code=400, detail="Either movie_id or episode_id is required")
    sub = Subtitle(**payload.model_dump())
    db.add(sub)
    db.commit()
    db.refresh(sub)
    return {"id": sub.id, "language_label": sub.language_label}


@router.get("/users", response_model=List[UserOut])
def admin_list_users(
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    users = db.query(User).options(joinedload(User.role)).order_by(User.id.desc()).all()
    return [
        UserOut(
            id=u.id,
            email=u.email,
            full_name=u.full_name,
            role=u.role.name if u.role else "user",
            is_verified=u.is_verified,
            is_active=u.is_active,
            created_at=u.created_at,
        )
        for u in users
    ]


@router.patch("/users/{user_id}/toggle")
def admin_toggle_user(
    user_id: int,
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    if user_id == admin_user.id:
        raise HTTPException(status_code=400, detail="Cannot deactivate your own admin account")
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    user.is_active = not user.is_active
    db.commit()
    return {"id": user.id, "is_active": user.is_active}


@router.get("/payments", response_model=List[PaymentOut])
def admin_list_payments(
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return db.query(Payment).order_by(Payment.created_at.desc()).limit(100).all()


@router.get("/subscriptions")
def admin_list_subscriptions(
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    subs = (
        db.query(Subscription)
        .options(joinedload(Subscription.user), joinedload(Subscription.plan))
        .order_by(Subscription.id.desc())
        .limit(100)
        .all()
    )
    return [
        {
            "id": s.id,
            "user_email": s.user.email if s.user else "",
            "plan_name": s.plan.name if s.plan else "",
            "price_inr": s.plan.price_inr if s.plan else 0,
            "status": s.status,
            "current_period_end": s.current_period_end,
        }
        for s in subs
    ]


@router.post("/upload")
async def admin_upload_asset(
    file: UploadFile = File(...),
    _admin: User = Depends(require_admin),
):
    allowed_exts = {".mp4", ".m3u8", ".vtt", ".jpg", ".jpeg", ".png", ".webp"}
    ext = os.path.splitext(file.filename or "")[1].lower()
    if ext not in allowed_exts:
        raise HTTPException(status_code=400, detail=f"Unsupported file extension: {ext}")

    os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
    safe_name = f"{secrets.token_hex(12)}{ext}"
    dest_path = os.path.join(settings.UPLOAD_DIR, safe_name)

    content = await file.read()
    with open(dest_path, "wb") as f:
        f.write(content)

    return {"filename": safe_name, "url": f"/uploads/{safe_name}", "size_bytes": len(content)}
