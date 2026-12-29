from collections import Counter
from typing import List, Set
from sqlalchemy.orm import Session, joinedload

from app.models.catalog import Genre, Movie, MovieGenre, TVShow, TVShowGenre
from app.models.engagement import Rating, WatchHistory


def get_recommended_content(
    db: Session,
    profile_id: int,
    is_kids: bool = False,
    limit: int = 12,
) -> dict:
    """
    Content-based recommendation engine:
    Scores unseen movies and TV shows by matching genres from the profile's
    watch history and positive ratings, weighted by item rating & popularity.
    """
    watched_movie_ids: Set[int] = set()
    watched_show_ids: Set[int] = set()
    genre_weights: Counter[int] = Counter()

    history_rows = (
        db.query(WatchHistory)
        .filter(WatchHistory.profile_id == profile_id)
        .order_by(WatchHistory.watched_at.desc())
        .limit(50)
        .all()
    )
    for h in history_rows:
        if h.movie_id:
            watched_movie_ids.add(h.movie_id)
            links = db.query(MovieGenre).filter(MovieGenre.movie_id == h.movie_id).all()
            for l in links:
                genre_weights[l.genre_id] += 2

    rating_rows = (
        db.query(Rating)
        .filter(Rating.profile_id == profile_id)
        .all()
    )
    for r in rating_rows:
        weight = 3 if r.score >= 4 else (-2 if r.score <= 2 else 1)
        if r.movie_id:
            links = db.query(MovieGenre).filter(MovieGenre.movie_id == r.movie_id).all()
            for l in links:
                genre_weights[l.genre_id] += weight
        if r.tv_show_id:
            links = db.query(TVShowGenre).filter(TVShowGenre.tv_show_id == r.tv_show_id).all()
            for l in links:
                genre_weights[l.genre_id] += weight

    kids_ratings = {"G", "PG", "TV-Y", "TV-Y7", "TV-G", "TV-PG"}

    movie_q = db.query(Movie).options(joinedload(Movie.genre_links).joinedload(MovieGenre.genre))
    if is_kids:
        movie_q = movie_q.filter(Movie.age_rating.in_(kids_ratings))
    movies = movie_q.all()

    show_q = db.query(TVShow).options(joinedload(TVShow.genre_links).joinedload(TVShowGenre.genre))
    if is_kids:
        show_q = show_q.filter(TVShow.age_rating.in_(kids_ratings))
    shows = show_q.all()

    scored_movies: List[tuple[float, Movie]] = []
    for m in movies:
        if m.id in watched_movie_ids and len(movies) > limit:
            continue
        g_score = sum(genre_weights.get(gl.genre_id, 0) for gl in m.genre_links)
        total = g_score * 10.0 + m.rating * 2.0 + m.popularity_score * 0.1
        scored_movies.append((total, m))

    scored_shows: List[tuple[float, TVShow]] = []
    for s in shows:
        if s.id in watched_show_ids and len(shows) > limit:
            continue
        g_score = sum(genre_weights.get(gl.genre_id, 0) for gl in s.genre_links)
        total = g_score * 10.0 + s.rating * 2.0 + s.popularity_score * 0.1
        scored_shows.append((total, s))

    scored_movies.sort(key=lambda x: x[0], reverse=True)
    scored_shows.sort(key=lambda x: x[0], reverse=True)

    return {
        "movies": [m for _, m in scored_movies[:limit]],
        "shows": [s for _, s in scored_shows[:limit]],
    }
