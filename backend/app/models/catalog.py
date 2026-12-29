from datetime import datetime, timezone
from sqlalchemy import (
    Boolean,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Genre(Base):
    __tablename__ = "genres"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(60), unique=True, nullable=False, index=True)
    slug: Mapped[str] = mapped_column(String(80), unique=True, nullable=False, index=True)
    tmdb_id: Mapped[int | None] = mapped_column(Integer, unique=True, nullable=True)

    movie_links: Mapped[list["MovieGenre"]] = relationship(
        "MovieGenre", back_populates="genre", cascade="all, delete-orphan"
    )
    tv_show_links: Mapped[list["TVShowGenre"]] = relationship(
        "TVShowGenre", back_populates="genre", cascade="all, delete-orphan"
    )


class Movie(Base):
    __tablename__ = "movies"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    tmdb_id: Mapped[int | None] = mapped_column(Integer, unique=True, nullable=True, index=True)
    title: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    slug: Mapped[str] = mapped_column(String(255), unique=True, nullable=False, index=True)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    release_year: Mapped[int] = mapped_column(Integer, nullable=False, index=True)
    runtime_minutes: Mapped[int] = mapped_column(Integer, default=120, nullable=False)
    age_rating: Mapped[str] = mapped_column(String(20), default="PG-13", nullable=False, index=True)
    rating: Mapped[float] = mapped_column(Float, default=8.0, nullable=False)
    popularity_score: Mapped[float] = mapped_column(Float, default=50.0, nullable=False, index=True)
    is_featured: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    is_trending: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    poster_url: Mapped[str] = mapped_column(String(600), nullable=False)
    backdrop_url: Mapped[str] = mapped_column(String(600), nullable=False)
    trailer_url: Mapped[str | None] = mapped_column(String(600), nullable=True)
    stream_url: Mapped[str] = mapped_column(String(600), nullable=False)
    mux_playback_id: Mapped[str | None] = mapped_column(String(200), nullable=True)
    cast_list: Mapped[str] = mapped_column(Text, default="", nullable=False)
    director: Mapped[str] = mapped_column(String(200), default="", nullable=False)
    intro_start_seconds: Mapped[int] = mapped_column(Integer, default=5, nullable=False)
    intro_end_seconds: Mapped[int] = mapped_column(Integer, default=25, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False
    )

    genre_links: Mapped[list["MovieGenre"]] = relationship(
        "MovieGenre", back_populates="movie", cascade="all, delete-orphan"
    )
    subtitles: Mapped[list["Subtitle"]] = relationship(
        "Subtitle", back_populates="movie", cascade="all, delete-orphan"
    )


class TVShow(Base):
    __tablename__ = "tv_shows"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    tmdb_id: Mapped[int | None] = mapped_column(Integer, unique=True, nullable=True, index=True)
    title: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    slug: Mapped[str] = mapped_column(String(255), unique=True, nullable=False, index=True)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    release_year: Mapped[int] = mapped_column(Integer, nullable=False, index=True)
    age_rating: Mapped[str] = mapped_column(String(20), default="TV-14", nullable=False, index=True)
    rating: Mapped[float] = mapped_column(Float, default=8.5, nullable=False)
    popularity_score: Mapped[float] = mapped_column(Float, default=60.0, nullable=False, index=True)
    is_featured: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    is_trending: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    poster_url: Mapped[str] = mapped_column(String(600), nullable=False)
    backdrop_url: Mapped[str] = mapped_column(String(600), nullable=False)
    trailer_url: Mapped[str | None] = mapped_column(String(600), nullable=True)
    cast_list: Mapped[str] = mapped_column(Text, default="", nullable=False)
    director: Mapped[str] = mapped_column(String(200), default="", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False
    )

    genre_links: Mapped[list["TVShowGenre"]] = relationship(
        "TVShowGenre", back_populates="tv_show", cascade="all, delete-orphan"
    )
    seasons: Mapped[list["Season"]] = relationship(
        "Season", back_populates="tv_show", cascade="all, delete-orphan", order_by="Season.season_number"
    )


class Season(Base):
    __tablename__ = "seasons"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    tv_show_id: Mapped[int] = mapped_column(
        ForeignKey("tv_shows.id", ondelete="CASCADE"), nullable=False, index=True
    )
    season_number: Mapped[int] = mapped_column(Integer, nullable=False)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)

    tv_show: Mapped["TVShow"] = relationship("TVShow", back_populates="seasons")
    episodes: Mapped[list["Episode"]] = relationship(
        "Episode", back_populates="season", cascade="all, delete-orphan", order_by="Episode.episode_number"
    )

    __table_args__ = (UniqueConstraint("tv_show_id", "season_number", name="uq_show_season"),)


class Episode(Base):
    __tablename__ = "episodes"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    season_id: Mapped[int] = mapped_column(
        ForeignKey("seasons.id", ondelete="CASCADE"), nullable=False, index=True
    )
    episode_number: Mapped[int] = mapped_column(Integer, nullable=False)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    runtime_minutes: Mapped[int] = mapped_column(Integer, default=45, nullable=False)
    thumbnail_url: Mapped[str] = mapped_column(String(600), nullable=False)
    stream_url: Mapped[str] = mapped_column(String(600), nullable=False)
    mux_playback_id: Mapped[str | None] = mapped_column(String(200), nullable=True)
    intro_start_seconds: Mapped[int] = mapped_column(Integer, default=5, nullable=False)
    intro_end_seconds: Mapped[int] = mapped_column(Integer, default=25, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    season: Mapped["Season"] = relationship("Season", back_populates="episodes")
    subtitles: Mapped[list["Subtitle"]] = relationship(
        "Subtitle", back_populates="episode", cascade="all, delete-orphan"
    )

    __table_args__ = (UniqueConstraint("season_id", "episode_number", name="uq_season_episode"),)


class MovieGenre(Base):
    __tablename__ = "movie_genres"

    movie_id: Mapped[int] = mapped_column(
        ForeignKey("movies.id", ondelete="CASCADE"), primary_key=True
    )
    genre_id: Mapped[int] = mapped_column(
        ForeignKey("genres.id", ondelete="CASCADE"), primary_key=True
    )

    movie: Mapped["Movie"] = relationship("Movie", back_populates="genre_links")
    genre: Mapped["Genre"] = relationship("Genre", back_populates="movie_links")


class TVShowGenre(Base):
    __tablename__ = "tv_show_genres"

    tv_show_id: Mapped[int] = mapped_column(
        ForeignKey("tv_shows.id", ondelete="CASCADE"), primary_key=True
    )
    genre_id: Mapped[int] = mapped_column(
        ForeignKey("genres.id", ondelete="CASCADE"), primary_key=True
    )

    tv_show: Mapped["TVShow"] = relationship("TVShow", back_populates="genre_links")
    genre: Mapped["Genre"] = relationship("Genre", back_populates="tv_show_links")


class Subtitle(Base):
    __tablename__ = "subtitles"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    movie_id: Mapped[int | None] = mapped_column(
        ForeignKey("movies.id", ondelete="CASCADE"), nullable=True, index=True
    )
    episode_id: Mapped[int | None] = mapped_column(
        ForeignKey("episodes.id", ondelete="CASCADE"), nullable=True, index=True
    )
    language_code: Mapped[str] = mapped_column(String(10), nullable=False)
    language_label: Mapped[str] = mapped_column(String(60), nullable=False)
    vtt_url: Mapped[str] = mapped_column(String(600), nullable=False)
    is_default: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    movie: Mapped["Movie | None"] = relationship("Movie", back_populates="subtitles")
    episode: Mapped["Episode | None"] = relationship("Episode", back_populates="subtitles")
