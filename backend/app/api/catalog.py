from typing import List, Optional
from fastapi import APIRouter, Depends, Header, HTTPException, Query
from sqlalchemy import or_
from sqlalchemy.orm import Session, joinedload

from app.core.database import get_db
from app.core.redis_client import cache
from app.middleware.auth import get_current_profile, get_current_user, get_optional_user
from app.models.catalog import (
    Episode,
    Genre,
    Movie,
    MovieGenre,
    Season,
    TVShow,
    TVShowGenre,
)
from app.models.engagement import PlaybackProgress, Rating, SearchHistory, Watchlist
from app.models.user import Profile, User
from app.schemas.all import (
    EpisodeOut,
    GenreOut,
    HomeCatalogOut,
    HomeRowOut,
    MediaCardOut,
    MovieDetailOut,
    SeasonOut,
    SubtitleOut,
    TVShowDetailOut,
)
from app.services.recommendation_service import get_recommended_content

router = APIRouter(prefix="/catalog", tags=["Catalog"])

KIDS_RATINGS = {"G", "PG", "TV-Y", "TV-Y7", "TV-G", "TV-PG"}


def _movie_to_card(m: Movie) -> MediaCardOut:
    return MediaCardOut(
        id=m.id,
        media_type="movie",
        title=m.title,
        slug=m.slug,
        description=m.description,
        release_year=m.release_year,
        runtime_minutes=m.runtime_minutes,
        age_rating=m.age_rating,
        rating=m.rating,
        popularity_score=m.popularity_score,
        is_featured=m.is_featured,
        is_trending=m.is_trending,
        poster_url=m.poster_url,
        backdrop_url=m.backdrop_url,
        trailer_url=m.trailer_url,
        genres=[gl.genre.name for gl in m.genre_links if gl.genre],
    )


def _show_to_card(s: TVShow) -> MediaCardOut:
    return MediaCardOut(
        id=s.id,
        media_type="tv",
        title=s.title,
        slug=s.slug,
        description=s.description,
        release_year=s.release_year,
        runtime_minutes=None,
        age_rating=s.age_rating,
        rating=s.rating,
        popularity_score=s.popularity_score,
        is_featured=s.is_featured,
        is_trending=s.is_trending,
        poster_url=s.poster_url,
        backdrop_url=s.backdrop_url,
        trailer_url=s.trailer_url,
        genres=[gl.genre.name for gl in s.genre_links if gl.genre],
    )


@router.get("/landing", response_model=HomeCatalogOut)
def get_landing_catalog(db: Session = Depends(get_db)):
    cached = cache.get("catalog:landing")
    if cached:
        return cached

    movies = (
        db.query(Movie)
        .options(joinedload(Movie.genre_links).joinedload(MovieGenre.genre))
        .all()
    )
    shows = (
        db.query(TVShow)
        .options(joinedload(TVShow.genre_links).joinedload(TVShowGenre.genre))
        .all()
    )

    all_cards = [_movie_to_card(m) for m in movies] + [_show_to_card(s) for s in shows]
    featured = next((c for c in all_cards if c.is_featured), all_cards[0] if all_cards else None)
    trending = sorted([c for c in all_cards if c.is_trending], key=lambda x: x.popularity_score, reverse=True)
    popular = sorted(all_cards, key=lambda x: x.popularity_score, reverse=True)
    top_rated = sorted(all_cards, key=lambda x: x.rating, reverse=True)

    result = HomeCatalogOut(
        featured=featured,
        rows=[
            HomeRowOut(key="trending", title="Trending Now", items=trending[:10]),
            HomeRowOut(key="popular", title="Popular on StreamFlix", items=popular[:10]),
            HomeRowOut(key="top_rated", title="Top Rated Titles", items=top_rated[:10]),
        ],
    )
    cache.set("catalog:landing", result.model_dump(), ttl_seconds=120)
    return result


@router.get("/home", response_model=HomeCatalogOut)
def get_home_catalog(
    current_user: User = Depends(get_current_user),
    profile: Profile = Depends(get_current_profile),
    db: Session = Depends(get_db),
):
    movie_q = db.query(Movie).options(joinedload(Movie.genre_links).joinedload(MovieGenre.genre))
    show_q = db.query(TVShow).options(joinedload(TVShow.genre_links).joinedload(TVShowGenre.genre))

    if profile.is_kids:
        movie_q = movie_q.filter(Movie.age_rating.in_(KIDS_RATINGS))
        show_q = show_q.filter(TVShow.age_rating.in_(KIDS_RATINGS))

    movies = movie_q.all()
    shows = show_q.all()

    movie_cards = [_movie_to_card(m) for m in movies]
    show_cards = [_show_to_card(s) for s in shows]
    all_cards = movie_cards + show_cards

    featured = next((c for c in all_cards if c.is_featured), all_cards[0] if all_cards else None)

    # Continue Watching for this profile
    progress_rows = (
        db.query(PlaybackProgress)
        .filter(
            PlaybackProgress.profile_id == profile.id,
            PlaybackProgress.progress_percent > 1.0,
            PlaybackProgress.progress_percent < 95.0,
        )
        .order_by(PlaybackProgress.updated_at.desc())
        .limit(12)
        .all()
    )
    continue_items: List[MediaCardOut] = []
    movie_map = {m.id: m for m in movies}
    for pr in progress_rows:
        if pr.movie_id and pr.movie_id in movie_map:
            card = _movie_to_card(movie_map[pr.movie_id])
            card.progress_percent = round(pr.progress_percent, 1)
            card.position_seconds = pr.position_seconds
            continue_items.append(card)
        elif pr.episode_id:
            ep = (
                db.query(Episode)
                .options(joinedload(Episode.season).joinedload(Season.tv_show).joinedload(TVShow.genre_links).joinedload(TVShowGenre.genre))
                .filter(Episode.id == pr.episode_id)
                .first()
            )
            if ep and ep.season and ep.season.tv_show:
                show = ep.season.tv_show
                if profile.is_kids and show.age_rating not in KIDS_RATINGS:
                    continue
                card = _show_to_card(show)
                card.progress_percent = round(pr.progress_percent, 1)
                card.position_seconds = pr.position_seconds
                card.episode_id = ep.id
                card.episode_title = f"S{ep.season.season_number}:E{ep.episode_number} {ep.title}"
                continue_items.append(card)

    # Recommendations
    rec = get_recommended_content(db, profile.id, is_kids=profile.is_kids, limit=10)
    rec_cards = [_movie_to_card(m) for m in rec["movies"][:6]] + [_show_to_card(s) for s in rec["shows"][:4]]

    rows: List[HomeRowOut] = []
    if continue_items:
        rows.append(HomeRowOut(key="continue_watching", title="Continue Watching", items=continue_items))

    trending = sorted([c for c in all_cards if c.is_trending], key=lambda x: x.popularity_score, reverse=True)
    if trending:
        rows.append(HomeRowOut(key="trending", title="Trending Now", items=trending[:12]))

    if rec_cards:
        rows.append(HomeRowOut(key="recommended", title=f"Recommended for {profile.name}", items=rec_cards))

    top10 = sorted(all_cards, key=lambda x: x.popularity_score, reverse=True)[:10]
    if top10:
        rows.append(HomeRowOut(key="top_10", title="Top 10 Today", items=top10))

    if movie_cards:
        rows.append(
            HomeRowOut(
                key="popular_movies",
                title="Popular Movies",
                items=sorted(movie_cards, key=lambda x: x.popularity_score, reverse=True),
            )
        )

    if show_cards:
        rows.append(
            HomeRowOut(
                key="tv_shows",
                title="Binge-Worthy Series",
                items=sorted(show_cards, key=lambda x: x.popularity_score, reverse=True),
            )
        )

    # Genre rails
    for genre_name in ["Action", "Sci-Fi", "Thriller", "Comedy", "Romance", "Documentary"]:
        matched = [c for c in all_cards if genre_name in c.genres]
        if matched:
            rows.append(HomeRowOut(key=f"genre_{genre_name.lower()}", title=genre_name, items=matched))

    recently_added = sorted(all_cards, key=lambda x: (x.release_year, x.id), reverse=True)
    if recently_added:
        rows.append(HomeRowOut(key="recently_added", title="Recently Added", items=recently_added[:12]))

    return HomeCatalogOut(featured=featured, rows=rows)


@router.get("/genres", response_model=List[GenreOut])
def list_genres(db: Session = Depends(get_db)):
    return db.query(Genre).order_by(Genre.name.asc()).all()


@router.get("/movies/{movie_id}", response_model=MovieDetailOut)
def get_movie_detail(
    movie_id: int,
    x_profile_id: Optional[int] = Header(default=None, alias="X-Profile-Id"),
    current_user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    movie = (
        db.query(Movie)
        .options(
            joinedload(Movie.genre_links).joinedload(MovieGenre.genre),
            joinedload(Movie.subtitles),
        )
        .filter(Movie.id == movie_id)
        .first()
    )
    if not movie:
        raise HTTPException(status_code=404, detail="Movie not found")

    in_watchlist = False
    user_rating = None
    if current_user and x_profile_id:
        wl = (
            db.query(Watchlist)
            .filter(Watchlist.profile_id == x_profile_id, Watchlist.movie_id == movie.id)
            .first()
        )
        in_watchlist = wl is not None
        rt = (
            db.query(Rating)
            .filter(Rating.profile_id == x_profile_id, Rating.movie_id == movie.id)
            .first()
        )
        user_rating = rt.score if rt else None

    genre_ids = [gl.genre_id for gl in movie.genre_links]
    similar_movies = (
        db.query(Movie)
        .options(joinedload(Movie.genre_links).joinedload(MovieGenre.genre))
        .join(MovieGenre)
        .filter(MovieGenre.genre_id.in_(genre_ids), Movie.id != movie.id)
        .distinct()
        .limit(8)
        .all()
        if genre_ids
        else []
    )

    return MovieDetailOut(
        id=movie.id,
        title=movie.title,
        slug=movie.slug,
        description=movie.description,
        release_year=movie.release_year,
        runtime_minutes=movie.runtime_minutes,
        age_rating=movie.age_rating,
        rating=movie.rating,
        popularity_score=movie.popularity_score,
        poster_url=movie.poster_url,
        backdrop_url=movie.backdrop_url,
        trailer_url=movie.trailer_url,
        cast_list=[c.strip() for c in movie.cast_list.split(",") if c.strip()],
        director=movie.director,
        genres=[GenreOut.model_validate(gl.genre) for gl in movie.genre_links if gl.genre],
        subtitles=[SubtitleOut.model_validate(s) for s in movie.subtitles],
        in_watchlist=in_watchlist,
        user_rating=user_rating,
        similar=[_movie_to_card(m) for m in similar_movies],
    )


@router.get("/shows/{show_id}", response_model=TVShowDetailOut)
def get_show_detail(
    show_id: int,
    x_profile_id: Optional[int] = Header(default=None, alias="X-Profile-Id"),
    current_user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    show = (
        db.query(TVShow)
        .options(
            joinedload(TVShow.genre_links).joinedload(TVShowGenre.genre),
            joinedload(TVShow.seasons).joinedload(Season.episodes).joinedload(Episode.subtitles),
        )
        .filter(TVShow.id == show_id)
        .first()
    )
    if not show:
        raise HTTPException(status_code=404, detail="TV Show not found")

    in_watchlist = False
    user_rating = None
    if current_user and x_profile_id:
        wl = (
            db.query(Watchlist)
            .filter(Watchlist.profile_id == x_profile_id, Watchlist.tv_show_id == show.id)
            .first()
        )
        in_watchlist = wl is not None
        rt = (
            db.query(Rating)
            .filter(Rating.profile_id == x_profile_id, Rating.tv_show_id == show.id)
            .first()
        )
        user_rating = rt.score if rt else None

    genre_ids = [gl.genre_id for gl in show.genre_links]
    similar_shows = (
        db.query(TVShow)
        .options(joinedload(TVShow.genre_links).joinedload(TVShowGenre.genre))
        .join(TVShowGenre)
        .filter(TVShowGenre.genre_id.in_(genre_ids), TVShow.id != show.id)
        .distinct()
        .limit(8)
        .all()
        if genre_ids
        else []
    )

    seasons_out = []
    for s in show.seasons:
        eps_out = [
            EpisodeOut(
                id=ep.id,
                season_id=ep.season_id,
                episode_number=ep.episode_number,
                title=ep.title,
                description=ep.description,
                runtime_minutes=ep.runtime_minutes,
                thumbnail_url=ep.thumbnail_url,
                intro_start_seconds=ep.intro_start_seconds,
                intro_end_seconds=ep.intro_end_seconds,
                subtitles=[SubtitleOut.model_validate(sub) for sub in ep.subtitles],
            )
            for ep in s.episodes
        ]
        seasons_out.append(
            SeasonOut(
                id=s.id,
                tv_show_id=s.tv_show_id,
                season_number=s.season_number,
                title=s.title,
                description=s.description,
                episodes=eps_out,
            )
        )

    return TVShowDetailOut(
        id=show.id,
        title=show.title,
        slug=show.slug,
        description=show.description,
        release_year=show.release_year,
        age_rating=show.age_rating,
        rating=show.rating,
        popularity_score=show.popularity_score,
        poster_url=show.poster_url,
        backdrop_url=show.backdrop_url,
        trailer_url=show.trailer_url,
        cast_list=[c.strip() for c in show.cast_list.split(",") if c.strip()],
        director=show.director,
        genres=[GenreOut.model_validate(gl.genre) for gl in show.genre_links if gl.genre],
        seasons=seasons_out,
        in_watchlist=in_watchlist,
        user_rating=user_rating,
        similar=[_show_to_card(s) for s in similar_shows],
    )


@router.get("/search", response_model=List[MediaCardOut])
def search_catalog(
    q: str = Query(default="", max_length=200),
    genre: Optional[str] = Query(default=None),
    media_type: Optional[str] = Query(default=None, pattern="^(movie|tv)$"),
    sort: str = Query(default="popularity", pattern="^(popularity|rating|year)$"),
    x_profile_id: Optional[int] = Header(default=None, alias="X-Profile-Id"),
    current_user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    term = q.strip()
    if term and current_user and x_profile_id:
        db.add(SearchHistory(profile_id=x_profile_id, query=term))
        db.commit()

    results: List[MediaCardOut] = []

    if media_type in (None, "movie"):
        mq = db.query(Movie).options(joinedload(Movie.genre_links).joinedload(MovieGenre.genre))
        if term:
            like = f"%{term}%"
            mq = mq.filter(
                or_(
                    Movie.title.ilike(like),
                    Movie.description.ilike(like),
                    Movie.cast_list.ilike(like),
                    Movie.director.ilike(like),
                )
            )
        for m in mq.all():
            card = _movie_to_card(m)
            if genre and genre.lower() not in [g.lower() for g in card.genres]:
                continue
            results.append(card)

    if media_type in (None, "tv"):
        sq = db.query(TVShow).options(joinedload(TVShow.genre_links).joinedload(TVShowGenre.genre))
        if term:
            like = f"%{term}%"
            sq = sq.filter(
                or_(
                    TVShow.title.ilike(like),
                    TVShow.description.ilike(like),
                    TVShow.cast_list.ilike(like),
                    TVShow.director.ilike(like),
                )
            )
        for s in sq.all():
            card = _show_to_card(s)
            if genre and genre.lower() not in [g.lower() for g in card.genres]:
                continue
            results.append(card)

    if sort == "rating":
        results.sort(key=lambda x: x.rating, reverse=True)
    elif sort == "year":
        results.sort(key=lambda x: x.release_year, reverse=True)
    else:
        results.sort(key=lambda x: x.popularity_score, reverse=True)

    return results


@router.get("/search/history", response_model=List[str])
def get_search_history(
    profile: Profile = Depends(get_current_profile),
    db: Session = Depends(get_db),
):
    rows = (
        db.query(SearchHistory)
        .filter(SearchHistory.profile_id == profile.id)
        .order_by(SearchHistory.created_at.desc())
        .limit(10)
        .all()
    )
    seen = []
    for r in rows:
        if r.query not in seen:
            seen.append(r.query)
    return seen
