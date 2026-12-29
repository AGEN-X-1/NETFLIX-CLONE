from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session, joinedload

from app.core.database import get_db
from app.middleware.auth import get_current_profile
from app.models.catalog import Movie, MovieGenre, TVShow, TVShowGenre
from app.models.engagement import Rating, Review, Watchlist
from app.models.user import Profile
from app.schemas.all import MediaCardOut, RatingIn, ReviewIn, WatchlistIn
from app.api.catalog import _movie_to_card, _show_to_card

router = APIRouter(prefix="/watchlist", tags=["Watchlist & Ratings"])


@router.get("", response_model=List[MediaCardOut])
def get_my_list(
    profile: Profile = Depends(get_current_profile),
    db: Session = Depends(get_db),
):
    items = (
        db.query(Watchlist)
        .filter(Watchlist.profile_id == profile.id)
        .order_by(Watchlist.added_at.desc())
        .all()
    )
    cards: List[MediaCardOut] = []
    for w in items:
        if w.movie_id:
            m = (
                db.query(Movie)
                .options(joinedload(Movie.genre_links).joinedload(MovieGenre.genre))
                .filter(Movie.id == w.movie_id)
                .first()
            )
            if m:
                cards.append(_movie_to_card(m))
        elif w.tv_show_id:
            s = (
                db.query(TVShow)
                .options(joinedload(TVShow.genre_links).joinedload(TVShowGenre.genre))
                .filter(TVShow.id == w.tv_show_id)
                .first()
            )
            if s:
                cards.append(_show_to_card(s))
    return cards


@router.post("")
def add_to_watchlist(
    payload: WatchlistIn,
    profile: Profile = Depends(get_current_profile),
    db: Session = Depends(get_db),
):
    if payload.media_type == "movie":
        movie = db.query(Movie).filter(Movie.id == payload.content_id).first()
        if not movie:
            raise HTTPException(status_code=404, detail="Movie not found")
        existing = (
            db.query(Watchlist)
            .filter(Watchlist.profile_id == profile.id, Watchlist.movie_id == payload.content_id)
            .first()
        )
        if not existing:
            db.add(Watchlist(profile_id=profile.id, movie_id=payload.content_id))
            db.commit()
    else:
        show = db.query(TVShow).filter(TVShow.id == payload.content_id).first()
        if not show:
            raise HTTPException(status_code=404, detail="TV Show not found")
        existing = (
            db.query(Watchlist)
            .filter(Watchlist.profile_id == profile.id, Watchlist.tv_show_id == payload.content_id)
            .first()
        )
        if not existing:
            db.add(Watchlist(profile_id=profile.id, tv_show_id=payload.content_id))
            db.commit()
    return {"status": "added"}


@router.delete("/{media_type}/{content_id}")
def remove_from_watchlist(
    media_type: str,
    content_id: int,
    profile: Profile = Depends(get_current_profile),
    db: Session = Depends(get_db),
):
    q = db.query(Watchlist).filter(Watchlist.profile_id == profile.id)
    if media_type == "movie":
        q = q.filter(Watchlist.movie_id == content_id)
    elif media_type == "tv":
        q = q.filter(Watchlist.tv_show_id == content_id)
    else:
        raise HTTPException(status_code=400, detail="media_type must be 'movie' or 'tv'")
    q.delete()
    db.commit()
    return {"status": "removed"}


@router.post("/rate")
def rate_title(
    payload: RatingIn,
    profile: Profile = Depends(get_current_profile),
    db: Session = Depends(get_db),
):
    if payload.media_type == "movie":
        existing = (
            db.query(Rating)
            .filter(Rating.profile_id == profile.id, Rating.movie_id == payload.content_id)
            .first()
        )
        if existing:
            existing.score = payload.score
        else:
            db.add(Rating(profile_id=profile.id, movie_id=payload.content_id, score=payload.score))
    else:
        existing = (
            db.query(Rating)
            .filter(Rating.profile_id == profile.id, Rating.tv_show_id == payload.content_id)
            .first()
        )
        if existing:
            existing.score = payload.score
        else:
            db.add(Rating(profile_id=profile.id, tv_show_id=payload.content_id, score=payload.score))
    db.commit()
    return {"status": "rated", "score": payload.score}


@router.post("/review")
def review_title(
    payload: ReviewIn,
    profile: Profile = Depends(get_current_profile),
    db: Session = Depends(get_db),
):
    review = Review(
        profile_id=profile.id,
        movie_id=payload.content_id if payload.media_type == "movie" else None,
        tv_show_id=payload.content_id if payload.media_type == "tv" else None,
        title=payload.title,
        body=payload.body,
        rating=payload.rating,
    )
    db.add(review)
    db.commit()
    return {"status": "reviewed", "id": review.id}


@router.get("/reviews/{media_type}/{content_id}")
def get_title_reviews(
    media_type: str,
    content_id: int,
    db: Session = Depends(get_db),
):
    q = db.query(Review, Profile.name).join(Profile, Review.profile_id == Profile.id)
    if media_type == "movie":
        q = q.filter(Review.movie_id == content_id)
    elif media_type == "tv":
        q = q.filter(Review.tv_show_id == content_id)
    else:
        raise HTTPException(status_code=400, detail="media_type must be 'movie' or 'tv'")
    rows = q.order_by(Review.created_at.desc()).limit(25).all()
    return [
        {
            "id": r.id,
            "author": author_name,
            "title": r.title,
            "body": r.body,
            "rating": r.rating,
            "created_at": r.created_at,
        }
        for r, author_name in rows
    ]
