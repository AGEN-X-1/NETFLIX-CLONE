from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, ConfigDict, EmailStr, Field


# --- Auth ---
class RegisterRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    full_name: str = Field(min_length=2, max_length=120)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int
    user: "UserOut"


class VerifyEmailRequest(BaseModel):
    token: str


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    token: str
    new_password: str = Field(min_length=8, max_length=128)


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    email: EmailStr
    full_name: str
    role: str
    is_verified: bool
    is_active: bool
    created_at: datetime


# --- Profiles ---
class ProfileCreate(BaseModel):
    name: str = Field(min_length=1, max_length=60)
    avatar_url: str = Field(min_length=1, max_length=500)
    is_kids: bool = False
    maturity_rating: str = "TV-MA"
    preferred_language: str = "en"


class ProfileUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=60)
    avatar_url: Optional[str] = Field(default=None, min_length=1, max_length=500)
    is_kids: Optional[bool] = None
    maturity_rating: Optional[str] = None
    preferred_language: Optional[str] = None


class ProfileOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    name: str
    avatar_url: str
    is_kids: bool
    maturity_rating: str
    preferred_language: str
    created_at: datetime


# --- Catalog ---
class GenreOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    slug: str


class SubtitleOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    language_code: str
    language_label: str
    vtt_url: str
    is_default: bool


class EpisodeOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    season_id: int
    episode_number: int
    title: str
    description: str
    runtime_minutes: int
    thumbnail_url: str
    intro_start_seconds: int
    intro_end_seconds: int
    subtitles: List[SubtitleOut] = []


class SeasonOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    tv_show_id: int
    season_number: int
    title: str
    description: Optional[str] = None
    episodes: List[EpisodeOut] = []


class MediaCardOut(BaseModel):
    id: int
    media_type: str  # "movie" | "tv"
    title: str
    slug: str
    description: str
    release_year: int
    runtime_minutes: Optional[int] = None
    age_rating: str
    rating: float
    popularity_score: float
    is_featured: bool
    is_trending: bool
    poster_url: str
    backdrop_url: str
    trailer_url: Optional[str] = None
    genres: List[str] = []
    progress_percent: Optional[float] = None
    position_seconds: Optional[float] = None
    episode_id: Optional[int] = None
    episode_title: Optional[str] = None


class MovieDetailOut(BaseModel):
    id: int
    media_type: str = "movie"
    title: str
    slug: str
    description: str
    release_year: int
    runtime_minutes: int
    age_rating: str
    rating: float
    popularity_score: float
    poster_url: str
    backdrop_url: str
    trailer_url: Optional[str] = None
    cast_list: List[str] = []
    director: str
    genres: List[GenreOut] = []
    subtitles: List[SubtitleOut] = []
    in_watchlist: bool = False
    user_rating: Optional[int] = None
    similar: List[MediaCardOut] = []


class TVShowDetailOut(BaseModel):
    id: int
    media_type: str = "tv"
    title: str
    slug: str
    description: str
    release_year: int
    age_rating: str
    rating: float
    popularity_score: float
    poster_url: str
    backdrop_url: str
    trailer_url: Optional[str] = None
    cast_list: List[str] = []
    director: str
    genres: List[GenreOut] = []
    seasons: List[SeasonOut] = []
    in_watchlist: bool = False
    user_rating: Optional[int] = None
    similar: List[MediaCardOut] = []


class HomeRowOut(BaseModel):
    key: str
    title: str
    items: List[MediaCardOut]


class HomeCatalogOut(BaseModel):
    featured: Optional[MediaCardOut] = None
    rows: List[HomeRowOut]


# --- Streaming ---
class PlaybackInfoOut(BaseModel):
    media_type: str
    content_id: int
    title: str
    subtitle_text: Optional[str] = None
    signed_stream_url: str
    poster_url: str
    backdrop_url: str
    duration_seconds: float
    resume_position_seconds: float
    intro_start_seconds: int
    intro_end_seconds: int
    subtitles: List[SubtitleOut] = []
    next_episode_id: Optional[int] = None
    next_episode_title: Optional[str] = None


class PlaybackProgressIn(BaseModel):
    media_type: str = Field(pattern="^(movie|episode)$")
    content_id: int
    position_seconds: float = Field(ge=0)
    duration_seconds: float = Field(gt=0)


# --- Watchlist & Ratings ---
class WatchlistIn(BaseModel):
    media_type: str = Field(pattern="^(movie|tv)$")
    content_id: int


class RatingIn(BaseModel):
    media_type: str = Field(pattern="^(movie|tv)$")
    content_id: int
    score: int = Field(ge=1, le=5)


class ReviewIn(BaseModel):
    media_type: str = Field(pattern="^(movie|tv)$")
    content_id: int
    title: str = Field(min_length=2, max_length=150)
    body: str = Field(min_length=5, max_length=2000)
    rating: int = Field(ge=1, le=5)


# --- Subscriptions & Payments ---
class SubscriptionPlanOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    slug: str
    price_inr: int
    max_devices: int
    video_quality: str
    resolution: str
    features: List[str] = []


class CheckoutRequest(BaseModel):
    plan_id: int


class CheckoutOrderOut(BaseModel):
    order_id: str
    amount_inr: int
    amount_paise: int
    currency: str = "INR"
    key_id: str
    dev_mode: bool
    plan: SubscriptionPlanOut
    dev_signature: Optional[str] = None
    dev_payment_id: Optional[str] = None


class VerifyPaymentRequest(BaseModel):
    razorpay_order_id: str
    razorpay_payment_id: str
    razorpay_signature: str
    plan_id: int


class SubscriptionOut(BaseModel):
    id: int
    plan: SubscriptionPlanOut
    status: str
    current_period_start: Optional[datetime] = None
    current_period_end: Optional[datetime] = None
    cancel_at_period_end: bool


class PaymentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    amount_inr: int
    currency: str
    status: str
    razorpay_order_id: str
    razorpay_payment_id: Optional[str] = None
    payment_method: str
    created_at: datetime


# --- Admin ---
class AdminMovieCreate(BaseModel):
    title: str = Field(min_length=1, max_length=255)
    description: str = Field(min_length=5)
    release_year: int = Field(ge=1900, le=2100)
    runtime_minutes: int = Field(ge=1, le=600)
    age_rating: str = "PG-13"
    rating: float = Field(default=8.0, ge=0, le=10)
    is_featured: bool = False
    is_trending: bool = False
    poster_url: str
    backdrop_url: str
    trailer_url: Optional[str] = None
    stream_url: str
    cast_list: str = ""
    director: str = ""
    genre_ids: List[int] = []
    intro_start_seconds: int = 5
    intro_end_seconds: int = 25


class AdminMovieUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    release_year: Optional[int] = None
    runtime_minutes: Optional[int] = None
    age_rating: Optional[str] = None
    rating: Optional[float] = None
    is_featured: Optional[bool] = None
    is_trending: Optional[bool] = None
    poster_url: Optional[str] = None
    backdrop_url: Optional[str] = None
    trailer_url: Optional[str] = None
    stream_url: Optional[str] = None
    cast_list: Optional[str] = None
    director: Optional[str] = None
    genre_ids: Optional[List[int]] = None


class AdminGenreCreate(BaseModel):
    name: str = Field(min_length=2, max_length=60)


class AdminSubtitleCreate(BaseModel):
    movie_id: Optional[int] = None
    episode_id: Optional[int] = None
    language_code: str = Field(min_length=2, max_length=10)
    language_label: str = Field(min_length=2, max_length=60)
    vtt_url: str
    is_default: bool = False
